/* linker.ld */

/*
 * OUTPUT_FORMAT specifies the ELF format produced by the linker.
 * Since we are running a 32-bit protected-mode kernel,
 * we explicitly request elf32-i386.
 */
OUTPUT_FORMAT(elf32-i386)

/*
 * ENTRY defines the symbol where execution begins.
 * Stage 2 jumps to physical address 1 MiB, where _start is linked.
 */
ENTRY(_start)

/*
 * SECTIONS describes how the kernel image is laid out in memory.
 * The linker assigns virtual/physical addresses to each section.
 */
SECTIONS
{
    /*
     * Set the location counter to 1 MiB (0x00100000).
     *
     * This is a conventional kernel load address:
     * - below it: BIOS, bootloader, low memory
     * - above it: kernel code and data
     *
     * Our Stage 2 loader jumps directly to this address.
     */
    . = 1M;

    /*
     * .text section:
     * Contains executable kernel code.
     *
     * This includes:
     * - the kernel entry point (_start)
     * - all compiled C and assembly instructions
     */
    .text ALIGN(4K) :
    {
        /*
         * Collect all .text sections from all object files.
         * The wildcard .text* also matches sections like
         * .text.startup or .text.hot if the compiler emits them.
         */
        *(.text*)
    }

    /*
     * .rodata section:
     * Read-only data such as:
     * - string literals
     * - constant tables
     *
     * Separating this allows stricter permissions later
     * when paging is enabled.
     */
    .rodata ALIGN(4K) :
    {
        *(.rodata*)
    }

    /*
     * .data section:
     * Initialized global and static variables.
     * These have explicit initial values in the kernel image.
     */
    .data ALIGN(4K) :
    {
        *(.data*)
    }

    /*
     * .bss section:
     * Uninitialized global and static variables.
     *
     * The loader does not store actual data for .bss;
     * memory is simply reserved and zero-initialized.
     */
    .bss ALIGN(4K) :
    {
        /*
         * COMMON symbols represent uninitialized global variables
         * declared without 'static' (e.g., int x;).
         * These must be placed in .bss.
         */
        *(COMMON)

        /*
         * All .bss sections from all object files.
         */
        *(.bss*)
    }
        /* Export end of kernel */
    _kernel_end = .;

}
