/* kernel/core/stack.c - USING MEMORY AFTER KERNEL */
#include "stack.h"
#include <stdint.h>
#include <stdbool.h>
#include <kernel/tty.h>

/* kernel/core/stack.c - BETTER ALIGNMENT */

extern uint8_t _kernel_end;

#define STACK_SIZE_BYTES 4096       /* 4KB per stack */
#define MAX_STACKS 6

/* Align to 16-byte boundary (required for some operations) */
#define ALIGN_16(x) (((x) + 15) & ~15)

/* Calculate base: kernel_end + safety margin, aligned to page */
#define STACK_BASE_ADDR ((uint32_t)((((uint32_t)&_kernel_end) + 0x1000 + 0xFFF) & ~0xFFF))

static bool stack_used[MAX_STACKS];

void stack_init(void)
{
    for (int i = 0; i < MAX_STACKS; i++) {
        stack_used[i] = false;
    }
}

void* stack_alloc(void)
{
    for (int i = 0; i < MAX_STACKS; i++) {
        if (!stack_used[i]) {
            stack_used[i] = true;

            uint32_t stack_addr = STACK_BASE_ADDR + (i * STACK_SIZE_BYTES);
            uint32_t stack_top = stack_addr + STACK_SIZE_BYTES;

            /* Align stack top to 16-byte boundary */
            stack_top = stack_top & ~15;

            return (void*)stack_top;
        }
    }
    return 0;
}

void stack_free(void* stack)
{
    uint32_t stack_top = (uint32_t)stack;

    for (int i = 0; i < MAX_STACKS; i++) {
        uint32_t this_stack_top = STACK_BASE_ADDR + (i * STACK_SIZE_BYTES) + STACK_SIZE_BYTES;
        this_stack_top = this_stack_top & ~15;

        if (stack_top == this_stack_top) {
            stack_used[i] = false;
            return;
        }
    }
}
