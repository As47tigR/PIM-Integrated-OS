/* kernel/core/stack.h */
#ifndef KERNEL_STACK_H
#define KERNEL_STACK_H

#include <stdint.h>

#define STACK_SIZE   4096
#define MAX_THREADS  16

void stack_init(void);
void* stack_alloc(void);
void stack_free(void* stack);

#endif
