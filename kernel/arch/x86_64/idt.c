/* kernel/arch/x86_64/idt.c - WITH ALL INTERRUPTS REGISTERED */
#include "idt.h"

/* IDT entry structure */
struct idt_entry {
    uint16_t offset_low;
    uint16_t selector;
    uint8_t zero;
    uint8_t type_attr;
    uint16_t offset_high;
} __attribute__((packed));

/* IDT pointer structure */
struct idt_ptr {
    uint16_t limit;
    uint32_t base;
} __attribute__((packed));

/* IDT with 256 entries */
static struct idt_entry idt[256];
static struct idt_ptr idtp;

/* External ISR handlers from assembly */
extern void isr0(void);
extern void isr14(void);
extern void isr32(void);  /* Timer */
extern void isr33(void);  /* Keyboard */

/* External function to load IDT */
extern void idt_load(uint32_t);

/* Set an IDT entry */
static void idt_set_gate(uint8_t num, uint32_t handler, uint16_t selector, uint8_t flags)
{
    idt[num].offset_low = handler & 0xFFFF;
    idt[num].selector = selector;
    idt[num].zero = 0;
    idt[num].type_attr = flags;
    idt[num].offset_high = (handler >> 16) & 0xFFFF;
}

void idt_init(void)
{
    /* Set up IDT pointer */
    idtp.limit = (sizeof(struct idt_entry) * 256) - 1;
    idtp.base = (uint32_t)&idt;

    /* Clear IDT */
    for (int i = 0; i < 256; i++) {
        idt[i].offset_low = 0;
        idt[i].selector = 0;
        idt[i].zero = 0;
        idt[i].type_attr = 0;
        idt[i].offset_high = 0;
    }

    /* Install exception handlers */
    idt_set_gate(0, (uint32_t)isr0, 0x08, 0x8E);   /* Divide by zero */
    idt_set_gate(14, (uint32_t)isr14, 0x08, 0x8E); /* Page fault */

    /* Install hardware interrupt handlers */
    idt_set_gate(32, (uint32_t)isr32, 0x08, 0x8E); /* Timer (IRQ0) */
    idt_set_gate(33, (uint32_t)isr33, 0x08, 0x8E); /* Keyboard (IRQ1) */

    /* Load the IDT */
    idt_load((uint32_t)&idtp);
}
