/* kernel/arch/x86_64/ioapic.h */
#ifndef ARCH_X86_64_IOAPIC_H
#define ARCH_X86_64_IOAPIC_H

#include <stdint.h>

/*
 * I/O APIC (I/O Advanced Programmable Interrupt Controller)
 *
 * Routes hardware interrupts (keyboard, disk, network, etc.) to CPU cores.
 * Unlike PIC which has 16 IRQs, I/O APIC typically has 24 pins.
 *
 * Access via indirect MMIO:
 * - Register select at offset 0x00
 * - Data window at offset 0x10
 */

/* Default I/O APIC base address (may vary, check ACPI) */
#define IOAPIC_DEFAULT_BASE     0xFEC00000

/* I/O APIC Register Offsets (indirect access) */
#define IOAPIC_REG_ID           0x00    /* I/O APIC ID */
#define IOAPIC_REG_VER          0x01    /* I/O APIC Version */
#define IOAPIC_REG_ARB          0x02    /* I/O APIC Arbitration ID */
#define IOAPIC_REDTBL_BASE      0x10    /* Redirection Table Base (entries 0-23) */

/* Redirection Table Entry bits (64-bit entries, 2 registers each) */
#define IOAPIC_DELIVERY_FIXED   (0 << 8)    /* Deliver to specific CPU */
#define IOAPIC_DELIVERY_LOWEST  (1 << 8)    /* Deliver to lowest priority CPU */
#define IOAPIC_DELIVERY_SMI     (2 << 8)    /* System Management Interrupt */
#define IOAPIC_DELIVERY_NMI     (4 << 8)    /* Non-Maskable Interrupt */
#define IOAPIC_DELIVERY_INIT    (5 << 8)    /* INIT signal */
#define IOAPIC_DELIVERY_EXTINT  (7 << 8)    /* External interrupt (for legacy PIC) */

#define IOAPIC_DEST_PHYSICAL    (0 << 11)   /* Physical destination mode */
#define IOAPIC_DEST_LOGICAL     (1 << 11)   /* Logical destination mode */

#define IOAPIC_POLARITY_HIGH    (0 << 13)   /* Active high */
#define IOAPIC_POLARITY_LOW     (1 << 13)   /* Active low */

#define IOAPIC_TRIGGER_EDGE     (0 << 15)   /* Edge triggered */
#define IOAPIC_TRIGGER_LEVEL    (1 << 15)   /* Level triggered */

#define IOAPIC_MASKED           (1 << 16)   /* Interrupt masked (disabled) */

/* Hardware IRQ numbers (same as PIC for compatibility) */
#define IRQ_TIMER               0           /* Programmable Interval Timer */
#define IRQ_KEYBOARD            1           /* Keyboard controller */
#define IRQ_CASCADE             2           /* Cascade (not used in APIC) */
#define IRQ_COM2                3           /* Serial port 2 */
#define IRQ_COM1                4           /* Serial port 1 */
#define IRQ_LPT2                5           /* Parallel port 2 */
#define IRQ_FLOPPY              6           /* Floppy disk controller */
#define IRQ_LPT1                7           /* Parallel port 1 */
#define IRQ_RTC                 8           /* Real Time Clock */
#define IRQ_ACPI                9           /* ACPI */
#define IRQ_AVAILABLE1          10          /* Available */
#define IRQ_AVAILABLE2          11          /* Available */
#define IRQ_MOUSE               12          /* PS/2 Mouse */
#define IRQ_FPU                 13          /* Floating Point Unit */
#define IRQ_ATA_PRIMARY         14          /* Primary ATA channel */
#define IRQ_ATA_SECONDARY       15          /* Secondary ATA channel */

/**
 * ioapic_init - Initialize the I/O APIC
 *
 * Sets up the I/O APIC and masks all interrupts initially.
 * Call after lapic_init() and before enabling specific IRQs.
 */
void ioapic_init(void);

/**
 * ioapic_enable_irq - Enable a specific hardware IRQ
 * @irq: IRQ number (0-23)
 * @vector: Interrupt vector to trigger (32-255)
 * @cpu: Destination CPU APIC ID (0 for BSP)
 *
 * Routes the IRQ to the specified CPU with the given vector.
 * Example: ioapic_enable_irq(IRQ_KEYBOARD, 33, 0);
 */
void ioapic_enable_irq(uint8_t irq, uint8_t vector, uint8_t cpu);

/**
 * ioapic_disable_irq - Disable (mask) a specific hardware IRQ
 * @irq: IRQ number (0-23)
 */
void ioapic_disable_irq(uint8_t irq);

/**
 * ioapic_set_irq - Low-level: Set redirection table entry
 * @irq: IRQ number
 * @vector: Interrupt vector
 * @flags: Full 64-bit redirection entry
 *
 * For advanced use. Most code should use ioapic_enable_irq().
 */
void ioapic_set_irq(uint8_t irq, uint8_t vector, uint64_t flags);

/**
 * ioapic_read - Read I/O APIC register (indirect)
 * @reg: Register number
 * @return: Register value
 */
uint32_t ioapic_read(uint8_t reg);

/**
 * ioapic_write - Write I/O APIC register (indirect)
 * @reg: Register number
 * @value: Value to write
 */
void ioapic_write(uint8_t reg, uint32_t value);

/**
 * ioapic_get_max_redirects - Get number of IRQ inputs
 * @return: Number of redirection entries (typically 24)
 */
uint8_t ioapic_get_max_redirects(void);

#endif /* ARCH_X86_64_IOAPIC_H */
