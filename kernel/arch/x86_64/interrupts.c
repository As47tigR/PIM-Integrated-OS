/* kernel/arch/x86_64/interrupts.c - WITH UPTIME COUNTER (NO DEBUG) */
#include <kernel/tty.h>
#include "interrupts.h"
#include "../arch/x86_64/lapic.h"

extern void schedule(void);
extern void keyboard_handler(void);
extern void uptime_tick(void);  /* From commands.c */

static uint32_t schedule_counter = 0;

/* Store INIT_COUNT value - set by lapic_timer_init, checked in interrupt handler */
uint32_t timer_init_count = 0;

void isr_handler(struct interrupt_frame* frame)
{
    /* Exception handlers */
    if (frame->int_no == 0) {
        tty_write("\n\nEXCEPTION: Divide by zero\n");
        for (;;) __asm__ volatile("hlt");
    }
    if (frame->int_no == 13) {
        tty_write("\n\nEXCEPTION: GPF\n");
        for (;;) __asm__ volatile("hlt");
    }
    if (frame->int_no == 14) {
        tty_write("\n\nEXCEPTION: Page fault\n");
        for (;;) __asm__ volatile("hlt");
    }
    
    /* Timer interrupt (IRQ0 → INT32) */
    if (frame->int_no == 32) {
        /* Update uptime counter */
        uptime_tick();
        
        /* Safety check: Ensure INIT_COUNT is still set (some hardware might clear it) */
        if (timer_init_count != 0) {
            uint32_t current_init = lapic_read(LAPIC_TIMER_INIT);
            if (current_init == 0) {
                /* INIT_COUNT got cleared - restore it to keep timer running */
                lapic_write(LAPIC_TIMER_INIT, timer_init_count);
            }
        }
        
        /* Schedule every 100 ticks (once per second) */
        schedule_counter++;
        if (schedule_counter >= 100) {
            schedule_counter = 0;
            schedule();
        }
        
        /* CRITICAL: Send EOI before returning */
        lapic_send_eoi();
        return;
    }
    
    /* Keyboard interrupt (IRQ1 → INT33) */
    if (frame->int_no == 33) {
        keyboard_handler();
        lapic_send_eoi();
        return;
    }
    
    /* Other hardware interrupts */
    if (frame->int_no >= 32) {
        lapic_send_eoi();
    }
}