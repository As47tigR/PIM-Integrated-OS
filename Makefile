# Toolchain
CC = gcc
AS = x86_64-elf-as
LD = gcc

# Flags
CFLAGS = -ffreestanding -O2 -Wall -Wextra -nostdlib \
         -fno-builtin -fno-stack-protector -mno-red-zone
CFLAGS += -m64

ASFLAGS =
LDFLAGS = -T linker.ld -nostdlib

# Source files
C_SOURCES = \
    kernel/core/kernel.c \
    kernel/core/tty.c

ASM_SOURCES = \
    kernel/arch/x86_64/entry.S

OBJECTS = $(C_SOURCES:.c=.o) $(ASM_SOURCES:.S=.o)

# Default target
all: kernel.elf

# Compile C
%.o: %.c
	$(CC) $(CFLAGS) -I kernel/include -c $< -o $@

# Assemble
%.o: %.S
	$(CC) $(CFLAGS) -c $< -o $@

# Link
kernel.elf: $(OBJECTS)
	$(LD) -T linker.ld -nostdlib -no-pie $(OBJECTS) -o kernel.elf


# Clean
clean:
	rm -f $(OBJECTS) kernel.elf
