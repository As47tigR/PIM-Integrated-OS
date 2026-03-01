#!/bin/bash
# ============================================================
# Bootloader Test Script
# Creates a proper disk image and tests with QEMU
# ============================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Bootloader Build & Test ===${NC}"

# ============================================================
# Step 1: Create build directory
# ============================================================
echo -e "${YELLOW}[1/6] Creating build directories...${NC}"
mkdir -p boot/build
mkdir -p build

# ============================================================
# Step 2: Assemble Stage 1 (MBR bootloader)
# ============================================================
echo -e "${YELLOW}[2/6] Assembling Stage 1 bootloader...${NC}"
nasm -f bin boot/stage1/bootloader.asm -o boot/build/stage1.bin

# Verify Stage 1 is exactly 512 bytes
STAGE1_SIZE=$(stat -c%s boot/build/stage1.bin)
if [ "$STAGE1_SIZE" -ne 512 ]; then
    echo -e "${RED}ERROR: Stage 1 must be exactly 512 bytes, got $STAGE1_SIZE${NC}"
    exit 1
fi
echo -e "${GREEN}  ✓ Stage 1: $STAGE1_SIZE bytes${NC}"

# ============================================================
# Step 3: Assemble Stage 2 (Protected mode loader)
# ============================================================
echo -e "${YELLOW}[3/6] Assembling Stage 2 loader...${NC}"
nasm -f bin boot/stage2/loader.asm -o boot/build/stage2.bin

# Verify Stage 2 is exactly 1024 bytes (2 sectors)
STAGE2_SIZE=$(stat -c%s boot/build/stage2.bin)
if [ "$STAGE2_SIZE" -ne 1024 ]; then
    echo -e "${RED}ERROR: Stage 2 must be exactly 1024 bytes, got $STAGE2_SIZE${NC}"
    exit 1
fi
echo -e "${GREEN}  ✓ Stage 2: $STAGE2_SIZE bytes${NC}"

# ============================================================
# Step 4: Create disk image
# ============================================================
echo -e "${YELLOW}[4/6] Creating disk image...${NC}"

# Create a 10MB disk image (enough for bootloader + kernel later)
dd if=/dev/zero of=build/os.img bs=512 count=20480 status=none

# Write Stage 1 to sector 0 (MBR)
dd if=boot/build/stage1.bin of=build/os.img bs=512 count=1 conv=notrunc status=none
echo -e "${GREEN}  ✓ Stage 1 written to sector 0 (MBR)${NC}"

# Write Stage 2 to sector 1
dd if=boot/build/stage2.bin of=build/os.img bs=512 seek=1 count=2 conv=notrunc status=none
echo -e "${GREEN}  ✓ Stage 2 written to sectors 1-2${NC}"

# ============================================================
# Step 5: Verify disk image
# ============================================================
echo -e "${YELLOW}[5/6] Verifying disk image...${NC}"

# Check boot signature (0x55AA at offset 510)
BOOT_SIG=$(xxd -s 510 -l 2 -p build/os.img)
if [ "$BOOT_SIG" != "55aa" ]; then
    echo -e "${RED}ERROR: Invalid boot signature: $BOOT_SIG (expected 55aa)${NC}"
    exit 1
fi
echo -e "${GREEN}  ✓ Boot signature valid (0x55AA)${NC}"

# Show disk layout
echo -e "${GREEN}  ✓ Disk image created: build/os.img${NC}"
echo "     Sector 0:     Stage 1 (MBR)"
echo "     Sectors 1-2:  Stage 2 (Protected Mode Loader)"
echo "     Sectors 3+:   (Reserved for kernel)"

# ============================================================
# Step 6: Test with QEMU
# ============================================================
echo -e "${YELLOW}[6/6] Launching QEMU...${NC}"
echo -e "${GREEN}Expected output:${NC}"
echo "  1. 'B' printed by Stage 1"
echo "  2. 'P' in top-left corner (Stage 2 protected mode)"
echo ""
echo -e "${YELLOW}Press Ctrl+C to exit QEMU${NC}"
echo ""

# Run QEMU with basic settings
qemu-system-x86_64 \
    -drive file=build/os.img,format=raw \
    -m 512M \
    -no-reboot \
    -no-shutdown \
    -d cpu_reset \
    -D build/qemu.log

echo -e "${GREEN}=== Test Complete ===${NC}"
