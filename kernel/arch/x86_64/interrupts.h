/* kernel/arch/x86_64/interrupts.h */
#pragma once
#include <stdint.h>

struct interrupt_frame {
    // Segment registers (we pushed last, so they're first in memory)
    uint32_t gs, fs, es, ds;

    // General purpose registers (pusha order: EAX first, EDI last)
    uint32_t edi, esi, ebp, esp;
    uint32_t ebx, edx, ecx, eax;

    // Our pushes
    uint32_t int_no, err_code;

    // CPU automatic pushes
    uint32_t eip, cs, eflags;
};

void isr_handler(struct interrupt_frame* frame);
