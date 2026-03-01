/* kernel/core/scheduler.c - FIXED VERSION */
#include "scheduler.h"
#include "thread.h"
#include "stack.h"
#include <stdint.h>
#include <stdbool.h>

static struct thread* run_queue_head = 0;
static struct thread* run_queue_tail = 0;

struct thread* current_thread = 0;

/*
 * pending_reap - A terminated thread waiting to have its stack freed.
 * We can't free it immediately because we're still running on its stack
 * at the moment it terminates. Instead we store it here and free it at
 * the top of the NEXT schedule() call, by which point we are safely on
 * a different thread's stack.
 */
static struct thread* pending_reap = 0;

static volatile bool scheduling_enabled = false;

extern void free_thread_struct(struct thread* t);

void enable_scheduling(void)  { scheduling_enabled = true;  }
void disable_scheduling(void) { scheduling_enabled = false; }

void scheduler_init(void)
{
    run_queue_head  = 0;
    run_queue_tail  = 0;
    current_thread  = 0;
    pending_reap    = 0;
    scheduling_enabled = false;
}

void scheduler_add(struct thread* t)
{
    if (!t) return;

    t->next  = 0;
    t->state = THREAD_READY;

    if (run_queue_tail) {
        run_queue_tail->next = t;
        run_queue_tail = t;
    } else {
        run_queue_head = t;
        run_queue_tail = t;
    }
}

static void reap_thread(struct thread* t)
{
    stack_free((void*)t->stack_base);
    free_thread_struct(t);
}

struct thread* scheduler_pick_next(void)
{
    while (run_queue_head) {
        struct thread* t = run_queue_head;
        run_queue_head = t->next;
        if (!run_queue_head) run_queue_tail = 0;
        t->next = 0;

        /* Skip any terminated threads that somehow ended up in the queue */
        if (t->state == THREAD_TERMINATED) {
            reap_thread(t);
            continue;
        }

        return t;
    }
    return 0;
}

extern void switch_to_thread(uint32_t* old_esp, uint32_t new_esp);

void schedule(void)
{
    if (!scheduling_enabled) return;
    if (!current_thread && !run_queue_head) return;

    /*
     * Step 1: Reap any thread that terminated in the previous schedule()
     * call. At this point we are running on the CURRENT thread's stack,
     * so it is safe to free the old stack.
     */
    if (pending_reap) {
        reap_thread(pending_reap);
        pending_reap = 0;
    }

    struct thread* old = current_thread;

    if (old) {
        if (old->state == THREAD_RUNNING) {
            /* Normal yield - put back on the queue */
            old->state = THREAD_READY;
            scheduler_add(old);
        } else if (old->state == THREAD_TERMINATED) {
            /*
             * This thread is done. Don't re-queue it.
             * We can't free its stack yet because we're still on it.
             * Mark it for reaping at the top of the next schedule() call.
             */
            pending_reap = old;
        }
    }

    struct thread* next = scheduler_pick_next();
    if (!next) {
        current_thread = 0;
        return;
    }

    current_thread  = next;
    next->state     = THREAD_RUNNING;

    if (old) {
        switch_to_thread(&old->esp, next->esp);
        __asm__ volatile("sti");
        /*
         * We return here when this thread (old) is switched back to.
         * pending_reap will be handled at the top of the next schedule().
         */
    } else {
        /* First thread ever - jump directly */
        __asm__ volatile(
            "mov %0, %%esp\n"
            "popa\n"
            "iret\n"
            :
            : "r"(next->esp)
            : "memory"
        );
        __builtin_unreachable();
    }
}

struct thread* get_current_thread(void)
{
    return current_thread;
}