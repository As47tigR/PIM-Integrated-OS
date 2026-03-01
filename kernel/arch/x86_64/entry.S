.set STACK_SIZE, 16384

.section .bss
.align 16
stack_bottom:
    .skip STACK_SIZE
stack_top:

.align 4096
page_directory:
    .skip 4096
page_tables:
    .skip 4096 * 4   /* 4 page tables for first 16MB */

.section .text
.global _start
.type _start, @function

_start:
    cli

    /* Setup simple paging - identity map first 16MB */

    /* Clear page directory */
    mov $page_directory, %edi
    mov $0, %eax
    mov $1024, %ecx
    rep stosl

    /* Setup 4 page tables (each covers 4MB, total 16MB) */
    mov $page_tables, %edi
    mov $0x00000003, %eax  /* Present, writable */
    mov $4096, %ecx        /* 1024 entries × 4 tables */
1:
    stosl
    add $0x1000, %eax      /* Next 4KB page */
    loop 1b

    /* Fill page directory entries */
    mov $page_directory, %edi
    mov $page_tables, %eax
    or $0x3, %eax          /* Present, writable */
    mov %eax, (%edi)       /* PD[0] = page_table[0] */
    add $0x1000, %eax
    mov %eax, 4(%edi)      /* PD[1] = page_table[1] */
    add $0x1000, %eax
    mov %eax, 8(%edi)      /* PD[2] = page_table[2] */
    add $0x1000, %eax
    mov %eax, 12(%edi)     /* PD[3] = page_table[3] */

    /* Identity map APIC regions (0xFEC00000 and 0xFEE00000) */
    /* PDE index = addr / 4MB = 0xFEC / 4 = 0x3FB */
    mov $page_directory, %edi
    add $(0x3FB * 4), %edi
    mov $0xFEC00083, %eax  /* Map 0xFEC00000 with 4MB page */
    mov %eax, (%edi)

    /* Enable PSE (Page Size Extension) for 4MB pages */
    mov %cr4, %eax
    or $0x10, %eax
    mov %eax, %cr4

    /* Load page directory */
    mov $page_directory, %eax
    mov %eax, %cr3

    /* Enable paging */
    mov %cr0, %eax
    or $0x80000000, %eax
    mov %eax, %cr0

    /* Setup stack (MUST be 16-byte aligned) */
    mov $stack_top, %esp
    and $0xFFFFFFF0, %esp

    /* Push dummy return address */
    push $0

    /* Write 'E' to prove we're in entry */
    mov $0xB8000, %edi
    movb $'E', (%edi)
    movb $0x0F, 1(%edi)

    /* Call kernel */
    call kernel_entry

.hang:
    cli
    hlt
    jmp .hang
