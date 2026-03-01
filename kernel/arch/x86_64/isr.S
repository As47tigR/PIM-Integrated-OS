/* kernel/arch/x86_64/isr.S - UPDATED FOR THREADING */
.section .text

.global isr_stub_common
.extern isr_handler
.extern keyboard_handler
.extern schedule  /* NEW: scheduler for threading */

/* Exception handlers */
.global isr0
isr0:
    cli
    pushl $0    /* Fake error code */
    pushl $0    /* Interrupt number */
    jmp isr_stub_common

.global isr14
isr14:
    cli
    pushl $14   /* Interrupt number (CPU pushed error code) */
    jmp isr_stub_common

/* Hardware interrupt handlers */
.global isr32
isr32:
    cli
    pushl $0
    pushl $32   /* Timer interrupt */
    jmp isr_stub_timer  /* NEW: special handling for timer */

.global isr33
isr33:
    cli
    pushl $0
    pushl $33   /* Keyboard interrupt */
    jmp isr_stub_keyboard

/* Common exception handler */
isr_stub_common:
    pusha
    push %ds
    push %es
    push %fs
    push %gs

    mov $0x10, %ax
    mov %ax, %ds
    mov %ax, %es

    push %esp               /* Pass interrupt frame to handler */
    call isr_handler
    add $4, %esp

    pop %gs
    pop %fs
    pop %es
    pop %ds
    popa
    add $8, %esp           /* Remove error code + int number */
    sti
    iret

/* Timer interrupt handler - MAY cause context switch */
isr_stub_timer:
    pusha
    push %ds
    push %es
    push %fs
    push %gs

    mov $0x10, %ax
    mov %ax, %ds
    mov %ax, %es

    push %esp               /* Pass interrupt frame to handler */
    call isr_handler        /* This may call schedule() */
    add $4, %esp

    pop %gs
    pop %fs
    pop %es
    pop %ds
    popa
    add $8, %esp
    sti
    iret

/* Keyboard-specific handler */
isr_stub_keyboard:
    pusha
    push %ds
    push %es

    mov $0x10, %ax
    mov %ax, %ds
    mov %ax, %es

    call keyboard_handler  /* Directly call keyboard handler */

    pop %es
    pop %ds
    popa
    add $8, %esp          /* Remove fake error code + int number */
    sti
    iret
