/* kernel/arch/x86_64/ioapic.c - FIXED VERSION WITH KEYBOARD ENABLED */
#include "ioapic.h"

/*
 * I/O APIC uses indirect register access:
 * - Write register number to index register (offset 0x00)
 * - Read/write data via data register (offset 0x10)
 */

/* Global pointer to I/O APIC MMIO base */
static volatile uint32_t* ioapic_base = 0;

/* Cached max redirection entries */
static uint8_t max_redirects = 0;

/*
 * ioapic_write - Write to I/O APIC register
 *
 * Two-step process:
 * 1. Write register number to index register (offset 0)
 * 2. Write value to data window (offset 4, which is byte offset 0x10)
 */
void ioapic_write(uint8_t reg, uint32_t value)
{
    ioapic_base[0] = reg;        /* Select register */
    ioapic_base[4] = value;      /* Write value (offset 0x10 / 4 = 4) */
}

/*
 * ioapic_read - Read from I/O APIC register
 */
uint32_t ioapic_read(uint8_t reg)
{
    ioapic_base[0] = reg;        /* Select register */
    return ioapic_base[4];       /* Read value */
}

/*
 * ioapic_init - Initialize I/O APIC
 */
void ioapic_init(void)
{
    /* Set base address (in real OS, get from ACPI MADT table) */
    ioapic_base = (volatile uint32_t*)IOAPIC_DEFAULT_BASE;

    /*
     * Read version register to get max redirection entries
     *
     * Version register format:
     * Bits 0-7:   Version number
     * Bits 16-23: Maximum Redirection Entry (MRE)
     *             Actual count = MRE + 1
     */
    uint32_t ver = ioapic_read(IOAPIC_REG_VER);
    max_redirects = ((ver >> 16) & 0xFF) + 1;

    /*
     * Mask all interrupts initially
     *
     * Each redirection entry is 64 bits, but we access as two 32-bit registers
     * Setting bit 16 in the low register masks the interrupt
     */
    for (int i = 0; i < max_redirects; i++) {
        ioapic_set_irq(i, 0, IOAPIC_MASKED);
    }

    /*
     * Enable IRQs we need:
     * - Timer (IRQ0 → vector 32)
     * - Keyboard (IRQ1 → vector 33)
     */
    ioapic_enable_irq(0, 32, 0);  /* Timer: IRQ0 → INT32 → CPU0 */
    ioapic_enable_irq(1, 33, 0);  /* Keyboard: IRQ1 → INT33 → CPU0 */

    /*
     * Optional: Enable other IRQs you might need
     */
    // ioapic_enable_irq(12, 44, 0); /* Mouse: IRQ12 → INT44 → CPU0 */
}

/*
 * ioapic_set_irq - Set redirection table entry
 *
 * Each entry is 64 bits:
 * - Low 32 bits:  vector, delivery mode, destination mode, polarity, trigger, mask
 * - High 32 bits: destination CPU
 */
void ioapic_set_irq(uint8_t irq, uint8_t vector, uint64_t flags)
{
    /*
     * Redirection table starts at register 0x10
     * Each entry uses 2 registers (64 bits)
     * Entry N: registers (0x10 + N*2) and (0x10 + N*2 + 1)
     */
    uint8_t reg_low = IOAPIC_REDTBL_BASE + (irq * 2);
    uint8_t reg_high = reg_low + 1;

    /* Write high 32 bits first (destination) */
    ioapic_write(reg_high, (uint32_t)(flags >> 32));

    /* Write low 32 bits (vector + config) */
    ioapic_write(reg_low, (uint32_t)flags | vector);
}

/*
 * ioapic_enable_irq - Enable and route an IRQ
 *
 * @irq: Hardware IRQ number (0-23)
 * @vector: Interrupt vector to trigger (32-255)
 * @cpu: Destination CPU APIC ID
 */
void ioapic_enable_irq(uint8_t irq, uint8_t vector, uint8_t cpu)
{
    /*
     * Build redirection entry:
     *
     * Bits 0-7:   Vector (32-255)
     * Bits 8-10:  Delivery Mode (000 = Fixed - deliver to specific CPU)
     * Bit 11:     Destination Mode (0 = Physical - use APIC ID)
     * Bit 12:     Delivery Status (read-only)
     * Bit 13:     Pin Polarity (0 = Active High)
     * Bit 14:     Remote IRR (read-only, for level-triggered)
     * Bit 15:     Trigger Mode (0 = Edge triggered)
     * Bit 16:     Mask (0 = Not masked / enabled)
     * Bits 17-55: Reserved
     * Bits 56-63: Destination (CPU APIC ID)
     */

    uint64_t entry = 0;

    /* Vector (bits 0-7) */
    entry |= vector;

    /* Delivery mode: Fixed (bits 8-10 = 000) */
    entry |= IOAPIC_DELIVERY_FIXED;

    /* Destination mode: Physical (bit 11 = 0) */
    entry |= IOAPIC_DEST_PHYSICAL;

    /* Pin polarity: Active high (bit 13 = 0) */
    entry |= IOAPIC_POLARITY_HIGH;

    /* Trigger mode: Edge triggered (bit 15 = 0) */
    entry |= IOAPIC_TRIGGER_EDGE;

    /* Mask: Not masked (bit 16 = 0) */
    /* entry |= 0; -- already 0 */

    /* Destination: CPU APIC ID (bits 56-63) */
    entry |= ((uint64_t)cpu << 56);

    /* Write the entry */
    ioapic_set_irq(irq, vector, entry);
}

/*
 * ioapic_disable_irq - Disable an IRQ
 */
void ioapic_disable_irq(uint8_t irq)
{
    /*
     * Just set the mask bit (bit 16)
     * We read the current entry and set bit 16
     */
    uint8_t reg_low = IOAPIC_REDTBL_BASE + (irq * 2);
    uint32_t entry_low = ioapic_read(reg_low);

    entry_low |= IOAPIC_MASKED;

    ioapic_write(reg_low, entry_low);
}

/*
 * ioapic_get_max_redirects - Get number of IRQ inputs
 */
uint8_t ioapic_get_max_redirects(void)
{
    return max_redirects;
}
