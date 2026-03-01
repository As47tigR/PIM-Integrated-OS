/* kernel/core/thread.c - DEBUG VERSION */
#include "thread.h"
#include "scheduler.h"
#include <kernel/tty.h>

extern void schedule(void);

void thread_yield(void)
{
    tty_write("[YIELD]");
    schedule();
    tty_write("[YIELD_BACK]");
}
