/* kernel/core/scheduler.h */
#ifndef SCHEDULER_H
#define SCHEDULER_H

#include "thread.h"
#include <stdint.h>

/* Initialize the scheduler */
void scheduler_init(void);

/* Add a thread to the run queue */
void scheduler_add(struct thread* t);

/* Pick the next thread to run */
struct thread* scheduler_pick_next(void);

/* Main scheduling function - switches to next thread */
void schedule(void);

/* Get the currently running thread */
struct thread* get_current_thread(void);

/* Enable/disable scheduling (called by kernel during boot) */
void enable_scheduling(void);
void disable_scheduling(void);

#endif /* SCHEDULER_H */
