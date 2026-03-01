/* kernel/arch/x86_64/pic.c */
#include "pic.h"

/*
 * I/O port operations
 *
 * x86 has a separate I/O address space accessed via IN/OUT instructions
 * These are inline assembly wrappers for those instructions
 */

static inline void outb(uint16_t port, uint8_t value)
{
    __asm__ volatile("outb %0, %1" : : "a"(value), "Nd"(port));
}

static inline uint8_t inb(uint16_t port)
{
    uint8_t ret;
    __asm__ volatile("inb %1, %0" : "=a"(ret) : "Nd"(port));
    return ret;
}

/*
 * io_wait - Small delay for I/O operations
 *
 * Some old hardware needs a brief pause between operations.
 * Writing to port 0x80 (POST diagnostic port) is a standard way
 * to create a small delay.
 */
static inline void io_wait(void)
{
    outb(0x80, 0);
}

/*
 * pic_init - Initialize and remap the PICs
 *
 * The initialization sequence is complex and must be done carefully:
 *
 * 1. Save current masks
 * 2. Send ICW1 (initialization command)
 * 3. Send ICW2 (vector offset - where to map IRQs)
 * 4. Send ICW3 (cascade configuration)
 * 5. Send ICW4 (additional configuration)
 * 6. Restore masks (all disabled initially)
 */
void pic_init(void)
{
    uint8_t mask1, mask2;

    /* Save current masks */
    mask1 = inb(PIC1_DATA);
    mask2 = inb(PIC2_DATA);

    /*
     * ICW1: Start initialization sequence (cascade mode)
     *
     * ICW1_INIT | ICW1_ICW4 means:
     * - We're initializing the PIC
     * - We will send ICW4 (additional config)
     */
    outb(PIC1_COMMAND, ICW1_INIT | ICW1_ICW4);
    io_wait();
    outb(PIC2_COMMAND, ICW1_INIT | ICW1_ICW4);
    io_wait();

    /*
     * ICW2: Set vector offsets
     *
     * This is THE crucial step for remapping!
     * We tell the PICs to map:
     * - Master (IRQ 0-7)  → Interrupts 32-39
     * - Slave  (IRQ 8-15) → Interrupts 40-47
     */
    outb(PIC1_DATA, PIC1_OFFSET);  /* Master PIC offset = 32 */
    io_wait();
    outb(PIC2_DATA, PIC2_OFFSET);  /* Slave PIC offset = 40 */
    io_wait();

    /*
     * ICW3: Configure cascade mode
     *
     * Master: Tell it there's a slave PIC at IRQ2 (bit 2 = 0x04)
     * Slave:  Tell it its cascade identity is 2
     */
    outb(PIC1_DATA, 0x04);  /* Slave PIC is at IRQ2 */
    io_wait();
    outb(PIC2_DATA, 0x02);  /* Slave identity: 2 */
    io_wait();

    /*
     * ICW4: Set mode
     *
     * ICW4_8086 = Use 8086/88 mode (not 8080/85 mode)
     * This is the standard x86 mode
     */
    outb(PIC1_DATA, ICW4_8086);
    io_wait();
    outb(PIC2_DATA, ICW4_8086);
    io_wait();

    /*
     * Mask all interrupts initially
     *
     * 0xFF = all bits set = all IRQs masked (disabled)
     * We'll enable specific IRQs later with pic_enable_irq()
     */
    outb(PIC1_DATA, 0xFF);
    io_wait();
    outb(PIC2_DATA, 0xFF);
    io_wait();
}

/*
 * pic_send_eoi - Send End of Interrupt signal
 * @irq: IRQ number (0-15)
 *
 * CRITICAL: Must be called at the end of EVERY hardware interrupt handler!
 *
 * If IRQ came from slave PIC (IRQ 8-15), we must send EOI to BOTH
 * the slave and the master (because slave is connected to master's IRQ2)
 */
void pic_send_eoi(uint8_t irq)
{
    if (irq >= 8) {
        /* IRQ came from slave PIC - send EOI to slave */
        outb(PIC2_COMMAND, PIC_EOI);
    }

    /* Always send EOI to master */
    outb(PIC1_COMMAND, PIC_EOI);
}

/*
 * pic_enable_irq - Enable (unmask) a specific IRQ
 * @irq: IRQ number (0-15)
 *
 * Reads the current mask, clears the bit for this IRQ, writes it back
 */
void pic_enable_irq(uint8_t irq)
{
    uint16_t port;
    uint8_t value;

    if (irq < 8) {
        /* IRQ 0-7: Master PIC */
        port = PIC1_DATA;
    } else {
        /* IRQ 8-15: Slave PIC */
        port = PIC2_DATA;
        irq -= 8;  /* Convert to 0-7 range for slave */
    }

    /* Read current mask, clear the bit for this IRQ, write back */
    value = inb(port);
    value &= ~(1 << irq);  /* Clear bit = enable IRQ */
    outb(port, value);
}

/*
 * pic_disable_irq - Disable (mask) a specific IRQ
 * @irq: IRQ number (0-15)
 *
 * Reads the current mask, sets the bit for this IRQ, writes it back
 */
void pic_disable_irq(uint8_t irq)
{
    uint16_t port;
    uint8_t value;

    if (irq < 8) {
        port = PIC1_DATA;
    } else {
        port = PIC2_DATA;
        irq -= 8;
    }

    value = inb(port);
    value |= (1 << irq);  /* Set bit = disable IRQ */
    outb(port, value);
}

/*
 * pic_get_irq_mask - Get current IRQ mask
 * @pic: 1 for master, 2 for slave
 *
 * Used for debugging - see which IRQs are masked
 */
uint8_t pic_get_irq_mask(uint8_t pic)
{
    if (pic == 1) {
        return inb(PIC1_DATA);
    } else {
        return inb(PIC2_DATA);
    }
}
