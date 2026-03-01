/* kernel/core/thread_create.c - FIXED VERSION WITH DEBUG */
#include "thread.h"
#include "stack.h"
#include "scheduler.h"
#include <kernel/tty.h>

#define KERNEL_CS 0x08
#define EFLAGS_IF 0x200

static int next_tid = 1;

#define THREAD_POOL_SIZE 12

static struct thread thread_pool[THREAD_POOL_SIZE];
static bool thread_pool_used[THREAD_POOL_SIZE];
static bool pool_initialized = false;

/* current_thread is defined in scheduler.c */
extern struct thread* current_thread;

static void init_thread_pool(void)
{
    for (int i = 0; i < THREAD_POOL_SIZE; i++) {
        thread_pool_used[i] = false;
    }
}

static struct thread* alloc_thread_struct(void)
{
    for (int i = 0; i < THREAD_POOL_SIZE; i++) {
        if (!thread_pool_used[i]) {
            thread_pool_used[i] = true;
            return &thread_pool[i];
        }
    }
    return 0;
}

void free_thread_struct(struct thread* t)
{
    for (int i = 0; i < THREAD_POOL_SIZE; i++) {
        if (&thread_pool[i] == t) {
            thread_pool_used[i] = false;
            return;
        }
    }
}

/* get_current_thread is defined in scheduler.c */

/* ------------------------------------------------------------------ */
/* Debug helpers                                                        */
/* ------------------------------------------------------------------ */

static void tty_write_int(int n)
{
    char buf[12];
    int i = 11;
    buf[i] = '\0';
    if (n == 0) { tty_write("0"); return; }
    if (n < 0)  { tty_write("-"); n = -n; }
    while (n > 0 && i > 0) {
        buf[--i] = '0' + (n % 10);
        n /= 10;
    }
    tty_write(&buf[i]);
}

static void debug_pool_status(void)
{
    int free_slots = 0;
    for (int i = 0; i < THREAD_POOL_SIZE; i++) {
        if (!thread_pool_used[i]) free_slots++;
    }
    tty_write("DBG: thread_pool free=");
    tty_write_int(free_slots);
    tty_write("/12\n");
}

/* ------------------------------------------------------------------ */
/* thread_create                                                        */
/* ------------------------------------------------------------------ */

/*
 * Stack layout to match switch_to_thread (low -> high addr):
 *   popa frame: EDI ESI EBP ESP(ignored) EBX EDX ECX EAX
 *   iret frame: EIP CS EFLAGS
 */
struct thread* thread_create(void (*entry)(void))
{
    if (!pool_initialized) {
        init_thread_pool();
        pool_initialized = true;
    }

    tty_write("DBG: thread_create called\n");
    debug_pool_status();

    void* stack_top = stack_alloc();
    if (!stack_top) {
        tty_write("DBG: FAIL - stack_alloc exhausted\n");
        return 0;
    }
    tty_write("DBG: stack_alloc OK\n");

    uint32_t* sp = (uint32_t*)stack_top;

    /* iret frame */
    *(--sp) = EFLAGS_IF;
    *(--sp) = KERNEL_CS;
    *(--sp) = (uint32_t)entry;

    /* popa frame */
    *(--sp) = 0;  /* EAX */
    *(--sp) = 0;  /* ECX */
    *(--sp) = 0;  /* EDX */
    *(--sp) = 0;  /* EBX */
    *(--sp) = 0;  /* ESP (ignored by popa) */
    *(--sp) = 0;  /* EBP */
    *(--sp) = 0;  /* ESI */
    *(--sp) = 0;  /* EDI */

    struct thread* t = alloc_thread_struct();
    if (!t) {
        tty_write("DBG: FAIL - thread pool exhausted\n");
        stack_free(stack_top);
        return 0;
    }
    tty_write("DBG: alloc_thread_struct OK, tid=");
    tty_write_int(next_tid);
    tty_write("\n");

    t->esp        = (uint32_t)sp;
    t->stack_base = (uint32_t)stack_top;
    t->state      = THREAD_READY;
    t->tid        = next_tid++;
    t->next       = 0;

    tty_write("DBG: thread_create SUCCESS\n");
    return t;
}

void thread_yield(void)
{
    schedule();
}

void thread_exit(void)
{
    struct thread* t = get_current_thread();
    if (t) {
        tty_write("DBG: thread_exit tid=");
        tty_write_int((int)t->tid);
        tty_write("\n");
        t->state = THREAD_TERMINATED;
    }
    while (1) {
        thread_yield();
    }
}