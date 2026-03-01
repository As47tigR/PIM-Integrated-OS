/* kernel/arch/x86_64/pic.h */
#ifndef ARCH_X86_64_PIC_H
#define ARCH_X86_64_PIC_H

#include <stdint.h>

/*
 * PIC (Programmable Interrupt Controller) - Intel 8259
 *
 * The PC has TWO PICs in a master-slave configuration:
 * - Master PIC: Handles IRQ 0-7
 * - Slave PIC: Handles IRQ 8-15 (connected to Master's IRQ2)
 *
 * By default, PICs map to interrupts 0-15, which conflicts with
 * CPU exceptions (0-31). We MUST remap them!
 */

/* PIC I/O Ports */
#define PIC1_COMMAND    0x20    /* Master PIC command port */
#define PIC1_DATA       0x21    /* Master PIC data port */
#define PIC2_COMMAND    0xA0    /* Slave PIC command port */
#define PIC2_DATA       0xA1    /* Slave PIC data port */

/* PIC Commands */
#define PIC_EOI         0x20    /* End of Interrupt command */

/* Initialization Command Words (ICW) */
#define ICW1_ICW4       0x01    /* ICW4 needed */
#define ICW1_SINGLE     0x02    /* Single (cascade) mode */
#define ICW1_INTERVAL4  0x04    /* Call address interval 4 (8) */
#define ICW1_LEVEL      0x08    /* Level triggered mode */
#define ICW1_INIT       0x10    /* Initialization required */

#define ICW4_8086       0x01    /* 8086/88 mode */
#define ICW4_AUTO       0x02    /* Auto EOI */
#define ICW4_BUF_SLAVE  0x08    /* Buffered mode/slave */
#define ICW4_BUF_MASTER 0x0C    /* Buffered mode/master */
#define ICW4_SFNM       0x10    /* Special fully nested */

/*
 * We remap PIC to start at interrupt 32 (after CPU exceptions)
 * Master PIC: IRQ 0-7  → INT 32-39
 * Slave PIC:  IRQ 8-15 → INT 40-47
 */
#define PIC1_OFFSET     32      /* Master PIC offset */
#define PIC2_OFFSET     40      /* Slave PIC offset */

/* Hardware IRQ numbers */
#define IRQ_TIMER       0       /* Programmable Interval Timer */
#define IRQ_KEYBOARD    1       /* Keyboard controller */
#define IRQ_CASCADE     2       /* Cascade (internal - used by slave PIC) */
#define IRQ_COM2        3       /* Serial port 2 */
#define IRQ_COM1        4       /* Serial port 1 */
#define IRQ_LPT2        5       /* Parallel port 2 */
#define IRQ_FLOPPY      6       /* Floppy disk controller */
#define IRQ_LPT1        7       /* Parallel port 1 */
#define IRQ_RTC         8       /* Real Time Clock */
#define IRQ_ACPI        9       /* ACPI */
#define IRQ_AVAILABLE1  10      /* Available */
#define IRQ_AVAILABLE2  11      /* Available */
#define IRQ_MOUSE       12      /* PS/2 Mouse */
#define IRQ_FPU         13      /* Floating Point Unit / Coprocessor */
#define IRQ_ATA_PRIMARY 14      /* Primary ATA channel */
#define IRQ_ATA_SECONDARY 15    /* Secondary ATA channel */

/* Function declarations */

/**
 * pic_init - Initialize and remap the PICs
 *
 * Remaps the PICs so they don't conflict with CPU exceptions.
 * Master PIC: IRQ 0-7  → INT 32-39
 * Slave PIC:  IRQ 8-15 → INT 40-47
 *
 * All IRQs are initially MASKED (disabled).
 */
void pic_init(void);

/**
 * pic_send_eoi - Send End of Interrupt signal
 * @irq: The IRQ number (0-15)
 *
 * Must be called at the end of every hardware interrupt handler!
 * Tells the PIC that interrupt processing is complete.
 */
void pic_send_eoi(uint8_t irq);

/**
 * pic_enable_irq - Enable (unmask) a specific IRQ
 * @irq: The IRQ number to enable (0-15)
 *
 * Example: pic_enable_irq(IRQ_KEYBOARD) enables keyboard interrupts
 */
void pic_enable_irq(uint8_t irq);

/**
 * pic_disable_irq - Disable (mask) a specific IRQ
 * @irq: The IRQ number to disable (0-15)
 */
void pic_disable_irq(uint8_t irq);

/**
 * pic_get_irq_mask - Get current IRQ mask
 * @pic: 1 for master, 2 for slave
 * @return: Current mask (bit set = IRQ disabled)
 */
uint8_t pic_get_irq_mask(uint8_t pic);

#endif /* ARCH_X86_64_PIC_H */
