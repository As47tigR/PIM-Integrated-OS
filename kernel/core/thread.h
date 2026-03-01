/* kernel/core/thread.h - Updated with TERMINATED state */
#ifndef THREAD_H
#define THREAD_H

#include <stdint.h>

/* Thread states */
typedef enum {
    THREAD_READY,      /* Ready to run */
    THREAD_RUNNING,    /* Currently executing */
    THREAD_BLOCKED,    /* Waiting for something */
    THREAD_TERMINATED  /* Thread has finished/closed */
} thread_state_t;

/* Thread structure */
struct thread {
    uint32_t esp;              /* Stack pointer */
    uint32_t stack_base;       /* Base of stack (for cleanup) */
    thread_state_t state;      /* Current state */
    uint32_t tid;              /* Thread ID */
    struct thread* next;       /* Next thread in queue */
};

/* Thread API */
struct thread* thread_create(void (*entry_point)(void));
void thread_yield(void);
void thread_exit(void);
struct thread* get_current_thread(void);

#endif /* THREAD_H */
