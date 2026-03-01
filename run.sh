#!/bin/bash
set -e

echo "=== ASX OS: Build & Run (WITH WINDOW MANAGER) ==="

# ------------------------------------------------------------
# Directories
# ------------------------------------------------------------
BOOT_DIR=boot
BUILD_DIR=build
BOOT_BUILD_DIR=boot/build

STAGE1_SRC=boot/stage1/bootloader.asm
STAGE2_SRC=boot/stage2/loader.asm

STAGE1_BIN=${BOOT_BUILD_DIR}/stage1.bin
STAGE2_BIN=${BOOT_BUILD_DIR}/stage2.bin

KERNEL_ELF=${BUILD_DIR}/kernel.elf
KERNEL_BIN=${BUILD_DIR}/kernel.bin
DISK_IMG=${BUILD_DIR}/os.img

# ------------------------------------------------------------
# Colors
# ------------------------------------------------------------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# ------------------------------------------------------------
# Clean
# ------------------------------------------------------------
echo -e "${YELLOW}[1/7] Cleaning old build artifacts${NC}"
rm -rf ${BUILD_DIR} ${BOOT_BUILD_DIR}
mkdir -p ${BUILD_DIR} ${BOOT_BUILD_DIR}

# ------------------------------------------------------------
# Build Stage 1
# ------------------------------------------------------------
echo -e "${YELLOW}[2/7] Assembling Stage 1 (MBR)${NC}"
nasm -f bin ${STAGE1_SRC} -o ${STAGE1_BIN}

STAGE1_SIZE=$(stat -c%s ${STAGE1_BIN})
if [ "${STAGE1_SIZE}" != "512" ]; then
    echo -e "${RED}ERROR: Stage 1 must be exactly 512 bytes${NC}"
    exit 1
fi
echo -e "${GREEN}  ✓ Stage 1 OK${NC}"

# ------------------------------------------------------------
# Build Stage 2
# ------------------------------------------------------------
echo -e "${YELLOW}[3/7] Assembling Stage 2${NC}"
nasm -f bin ${STAGE2_SRC} -o ${STAGE2_BIN}

STAGE2_SIZE=$(stat -c%s ${STAGE2_BIN})
if [ "${STAGE2_SIZE}" != "1024" ]; then
    echo -e "${RED}ERROR: Stage 2 must be exactly 1024 bytes${NC}"
    exit 1
fi
echo -e "${GREEN}  ✓ Stage 2 OK${NC}"

# ------------------------------------------------------------
# Compiler selection
# ------------------------------------------------------------
echo -e "${YELLOW}[4/7] Building kernel (32-bit)${NC}"

if command -v i686-elf-gcc &> /dev/null; then
    CC=i686-elf-gcc
    LD=i686-elf-gcc
    echo -e "${GREEN}  Using i686-elf-gcc${NC}"
else
    CC="gcc -m32"
    LD="ld -m elf_i386"
    echo -e "${YELLOW}  Using gcc -m32${NC}"
fi

# CRITICAL FIX: Use -O0 instead of -O2
CFLAGS="-ffreestanding -O0 -g -Wall -Wextra \
        -fno-builtin -fno-stack-protector -nostdlib \
        -fno-omit-frame-pointer \
        -I kernel/include -I kernel"

# ------------------------------------------------------------
# Compile C files - KERNEL CORE
# ------------------------------------------------------------
echo -e "${GREEN}  Compiling kernel core...${NC}"
$CC $CFLAGS -c kernel/core/kernel.c -o ${BUILD_DIR}/kernel.o
$CC $CFLAGS -c kernel/core/tty.c -o ${BUILD_DIR}/tty.o
$CC $CFLAGS -c kernel/core/commands.c -o ${BUILD_DIR}/commands.o

# ------------------------------------------------------------
# Compile C files - THREADING
# ------------------------------------------------------------
echo -e "${GREEN}  Compiling threading system...${NC}"
$CC $CFLAGS -c kernel/core/stack.c -o ${BUILD_DIR}/stack.o
$CC $CFLAGS -c kernel/core/thread_create.c -o ${BUILD_DIR}/thread_create.o
$CC $CFLAGS -c kernel/core/scheduler.c -o ${BUILD_DIR}/scheduler.o

# ------------------------------------------------------------
# Compile C files - ARCH
# ------------------------------------------------------------
echo -e "${GREEN}  Compiling architecture...${NC}"
$CC $CFLAGS -c kernel/arch/x86_64/idt.c -o ${BUILD_DIR}/idt.o
$CC $CFLAGS -c kernel/arch/x86_64/interrupts.c -o ${BUILD_DIR}/interrupts.o
$CC $CFLAGS -c kernel/arch/x86_64/lapic.c -o ${BUILD_DIR}/lapic.o
$CC $CFLAGS -c kernel/arch/x86_64/ioapic.c -o ${BUILD_DIR}/ioapic.o
$CC $CFLAGS -c kernel/arch/x86_64/cpu_info.c -o ${BUILD_DIR}/cpu_info.o

# ------------------------------------------------------------
# Compile C files - DRIVERS
# ------------------------------------------------------------
echo -e "${GREEN}  Compiling drivers...${NC}"
$CC $CFLAGS -c kernel/drivers/keyboard.c -o ${BUILD_DIR}/keyboard.o

# ------------------------------------------------------------
# Compile Assembly files
# ------------------------------------------------------------
echo -e "${GREEN}  Assembling low-level code...${NC}"
$CC -ffreestanding -nostdlib -c kernel/arch/x86_64/entry.S -o ${BUILD_DIR}/entry.o
$CC -ffreestanding -nostdlib -c kernel/arch/x86_64/isr.S -o ${BUILD_DIR}/isr.o
$CC -ffreestanding -nostdlib -c kernel/arch/x86_64/idt_load.S -o ${BUILD_DIR}/idt_load.o

# Assemble threading context switch
echo -e "${GREEN}  Assembling threading context switch...${NC}"
nasm -f elf32 kernel/core/switch.asm -o ${BUILD_DIR}/switch.o

# ------------------------------------------------------------
# Link Kernel
# ------------------------------------------------------------
echo -e "${YELLOW}[5/7] Linking kernel${NC}"

OBJECTS="${BUILD_DIR}/entry.o \
        ${BUILD_DIR}/isr.o \
        ${BUILD_DIR}/idt_load.o \
        ${BUILD_DIR}/kernel.o \
        ${BUILD_DIR}/tty.o \
        ${BUILD_DIR}/commands.o \
        ${BUILD_DIR}/idt.o \
        ${BUILD_DIR}/interrupts.o \
        ${BUILD_DIR}/lapic.o \
        ${BUILD_DIR}/ioapic.o \
        ${BUILD_DIR}/cpu_info.o \
        ${BUILD_DIR}/keyboard.o \
        ${BUILD_DIR}/stack.o \
        ${BUILD_DIR}/thread_create.o \
        ${BUILD_DIR}/scheduler.o \
        ${BUILD_DIR}/switch.o"

if command -v i686-elf-gcc &> /dev/null; then
    $LD -m32 -nostdlib -no-pie -T linker.ld $OBJECTS -o ${KERNEL_ELF}
else
    $LD -T linker.ld $OBJECTS -o ${KERNEL_ELF}
fi

objcopy -O binary ${KERNEL_ELF} ${KERNEL_BIN}

KERNEL_SIZE=$(stat -c%s ${KERNEL_BIN})
echo -e "${GREEN}  ✓ Kernel linked (${KERNEL_SIZE} bytes)${NC}"

# ------------------------------------------------------------
# Create Disk Image
# ------------------------------------------------------------
echo -e "${YELLOW}[6/7] Creating disk image${NC}"
dd if=/dev/zero of=${DISK_IMG} bs=512 count=20480 status=none
dd if=${STAGE1_BIN} of=${DISK_IMG} bs=512 seek=0 conv=notrunc status=none
dd if=${STAGE2_BIN} of=${DISK_IMG} bs=512 seek=1 conv=notrunc status=none
dd if=${KERNEL_BIN} of=${DISK_IMG} bs=512 seek=3 conv=notrunc status=none

echo -e "${GREEN}  ✓ Disk image created (10 MB)${NC}"

# ------------------------------------------------------------
# Run QEMU
# ------------------------------------------------------------
echo -e "${YELLOW}[7/7] Booting QEMU${NC}"
echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║          ASX OS - TERMINAL MODE                   ║${NC}"
echo -e "${GREEN}╠════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Boot directly into terminal shell                ║${NC}"
echo -e "${GREEN}║  Type 'help' for available commands               ║${NC}"
echo -e "${GREEN}║                                                    ║${NC}"
echo -e "${GREEN}║  Commands:                                         ║${NC}"
echo -e "${GREEN}║    help     - Show help                            ║${NC}"
echo -e "${GREEN}║    clear    - Clear screen                         ║${NC}"
echo -e "${GREEN}║    cpuinfo  - CPU information                      ║${NC}"
echo -e "${GREEN}║    about    - About ASX OS                         ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════╝${NC}"
echo ""

qemu-system-x86_64 \
  -drive file=${DISK_IMG},format=raw \
  -m 256M \
  -no-reboot \
  -no-shutdown

echo -e "${GREEN}=== Done ===${NC}"