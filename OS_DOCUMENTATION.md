# ASX OS - Complete System Documentation

## Table of Contents
1. [OS Features Overview](#os-features-overview)
2. [System Architecture](#system-architecture)
3. [Threading System - Deep Dive](#threading-system---deep-dive)
4. [Context Switching Mechanism](#context-switching-mechanism)
5. [Scheduling Algorithm](#scheduling-algorithm)
6. [Thread Lifecycle](#thread-lifecycle)
7. [Stack Management](#stack-management)
8. [Interrupt-Driven Scheduling](#interrupt-driven-scheduling)

---

## OS Features Overview

**ASX OS v0.1** is a simple, educational operating system with the following features:

### Core Features:
1. **Multithreading** - Cooperative and preemptive thread scheduling
2. **Keyboard Input** - PS/2 keyboard driver with interrupt handling
3. **Terminal Interface** - Command-line shell with multiple commands
4. **APIC Support** - Local APIC (LAPIC) and IOAPIC for modern interrupt handling
5. **Command System** - Built-in commands (help, cpuinfo, uptime, etc.)
6. **Window Manager** - Basic window management system (partially implemented)
7. **Timer System** - 100 Hz timer for uptime tracking and scheduling

### Architecture:
- **CPU Architecture**: x86-64 (32-bit protected mode)
- **Boot Process**: Multi-stage bootloader (16-bit MBR → 32-bit loader → 64-bit kernel)
- **Memory Model**: Flat memory model with stack-based thread allocation
- **Interrupt Model**: APIC-based interrupt handling (replaces legacy PIC)

---

## System Architecture

### Boot Sequence:
```
1. BIOS loads MBR (bootloader.asm) at 0x7C00
2. Stage 1: 16-bit real mode bootloader
3. Stage 2: 32-bit protected mode loader (loader.asm)
4. Stage 3: Switch to 64-bit long mode (longmode.asm)
5. Kernel entry: kernel_entry() in kernel.c
```

### Initialization Order (from kernel_entry):
```
[1/11] IDT (Interrupt Descriptor Table)
[2/11] LAPIC (Local APIC initialization)
[3/11] Disable legacy PIC
[4/11] IOAPIC (I/O APIC initialization)
[5/11] Keyboard driver initialization
[6/11] Stack allocator initialization
[7/11] Scheduler initialization
[8/11] Create keyboard input thread
[9/11] Create terminal thread
[10/11] Add threads to scheduler
[11/11] Enable scheduling
[12/11] Start LAPIC timer (100 Hz)
```

---

## Threading System - Deep Dive

### Thread Structure

Each thread is represented by a `struct thread`:

```c
struct thread {
    uint32_t esp;              // Stack pointer (current position)
    uint32_t stack_base;       // Base address of stack (for cleanup)
    thread_state_t state;      // Current state (READY/RUNNING/BLOCKED/TERMINATED)
    uint32_t tid;              // Unique thread ID
    struct thread* next;        // Next thread in run queue (linked list)
};
```

### Thread States:
- **THREAD_READY**: Thread is ready to run, waiting in the run queue
- **THREAD_RUNNING**: Thread is currently executing on the CPU
- **THREAD_BLOCKED**: Thread is waiting for an event (not currently used)
- **THREAD_TERMINATED**: Thread has finished execution and is marked for cleanup

### Thread Pool System

The OS uses a **static thread pool** with 12 pre-allocated thread structures:

```c
#define THREAD_POOL_SIZE 12
static struct thread thread_pool[THREAD_POOL_SIZE];
static bool thread_pool_used[THREAD_POOL_SIZE];
```

**Why a pool?**
- Avoids dynamic memory allocation (no malloc/free)
- Predictable memory usage
- Fast allocation/deallocation
- Thread-safe (no fragmentation issues)

### Thread Creation Process

When `thread_create(entry_point)` is called:

1. **Allocate Stack**: Get a 4KB stack from the stack allocator
2. **Setup Stack Frame**: Create an initial stack frame that mimics an interrupt return:
   ```
   Stack Layout (high to low address):
   [Stack Top]
   ┌─────────────┐
   │ EDI = 0      │ ← popa frame
   │ ESI = 0      │
   │ EBP = 0      │
   │ ESP = 0      │ (ignored by popa)
   │ EBX = 0      │
   │ EDX = 0      │
   │ ECX = 0      │
   │ EAX = 0      │
   ├─────────────┤
   │ EIP = entry  │ ← iret frame
   │ CS = 0x08    │
   │ EFLAGS = IF  │ (interrupt flag enabled)
   └─────────────┘
   [Stack Bottom]
   ```

3. **Allocate Thread Struct**: Get an unused thread from the pool
4. **Initialize Thread**: Set esp, stack_base, state=READY, assign TID
5. **Return Thread**: Thread is ready to be added to scheduler

**Key Insight**: The stack is set up so that when the thread is first switched to, the `popa` and `iret` instructions will restore registers and jump to the entry point function.

---

## Context Switching Mechanism

### The `switch_to_thread()` Function

This is the **heart of the threading system**. It's written in assembly (`switch.asm`) because it needs precise control over the CPU state.

```asm
switch_to_thread:
    ; Get parameters BEFORE modifying stack
    mov eax, [esp + 4]   ; old_esp (pointer to save location)
    mov edx, [esp + 8]   ; new_esp (new stack pointer)
    
    ; Save current thread state (simulate interrupt frame)
    pushf                ; Save EFLAGS (includes IF flag!)
    push cs              ; Save CS
    push .return_point   ; Save return address (EIP)
    
    pusha                ; Save all general registers (EAX, ECX, EDX, EBX, ESP, EBP, ESI, EDI)
    
    ; Save the current ESP to old thread's struct
    mov [eax], esp
    
    ; Switch to new thread's stack
    mov esp, edx
    
    ; Restore new thread state
    popa                 ; Restore general registers
    iret                 ; Restore CS, EIP, EFLAGS (jumps to new thread!)
    
.return_point:
    ; When we switch back to this thread, we land here
    ret
```

### How Context Switching Works:

1. **Save Current Thread**:
   - Push all registers onto current stack (pusha)
   - Push interrupt frame (EFLAGS, CS, EIP)
   - Save ESP to old thread's `esp` field

2. **Switch Stacks**:
   - Load new thread's ESP into ESP register
   - Now we're running on the new thread's stack!

3. **Restore New Thread**:
   - `popa` restores all general registers
   - `iret` restores CS, EIP, and EFLAGS
   - CPU jumps to the new thread's code

4. **When Switching Back**:
   - The old thread's stack has `.return_point` as EIP
   - `iret` jumps to `.return_point`
   - Function returns normally

### Visual Representation:

```
Thread A (running)          Thread B (waiting)
┌─────────────┐            ┌─────────────┐
│   Code      │            │   Code      │
│   ...       │            │   ...       │
│   call      │            │   ...       │
│   schedule()│            │   ...       │
│   ...       │            │   ...       │
└─────────────┘            └─────────────┘
      │                          │
      │ switch_to_thread()       │
      ├─────────────────────────┤
      │                          │
      ▼                          ▼
┌─────────────┐            ┌─────────────┐
│ Saved State │            │ Saved State │
│ (on stack)  │            │ (on stack)  │
└─────────────┘            └─────────────┘
      │                          │
      └──────────┬───────────────┘
                 │
            [CPU Registers]
                 │
            ESP switches
```

---

## Scheduling Algorithm

### Run Queue Structure

The scheduler uses a **FIFO (First-In-First-Out) queue** implemented as a linked list:

```c
static struct thread* run_queue_head = 0;  // First thread to run
static struct thread* run_queue_tail = 0;   // Last thread in queue
struct thread* current_thread = 0;          // Currently running thread
```

### Scheduling Types

#### 1. **Cooperative Scheduling** (voluntary)
Threads call `thread_yield()` to give up CPU:
```c
void thread_yield(void) {
    schedule();  // Switch to next thread
}
```

#### 2. **Preemptive Scheduling** (timer-driven)
Timer interrupt (100 Hz) calls `schedule()` every second:
```c
// In interrupts.c
if (frame->int_no == 32) {  // Timer interrupt
    uptime_tick();
    schedule_counter++;
    if (schedule_counter >= 100) {  // Once per second
        schedule_counter = 0;
        schedule();
    }
}
```

### The `schedule()` Function - Step by Step

```c
void schedule(void) {
    // Step 1: Reap terminated threads from previous switch
    if (pending_reap) {
        reap_thread(pending_reap);  // Free stack and thread struct
        pending_reap = 0;
    }
    
    struct thread* old = current_thread;
    
    // Step 2: Handle current thread
    if (old) {
        if (old->state == THREAD_RUNNING) {
            // Normal yield - put back on queue
            old->state = THREAD_READY;
            scheduler_add(old);
        } else if (old->state == THREAD_TERMINATED) {
            // Thread finished - mark for cleanup (can't free stack yet!)
            pending_reap = old;
        }
    }
    
    // Step 3: Pick next thread from queue
    struct thread* next = scheduler_pick_next();
    if (!next) {
        current_thread = 0;
        return;  // No threads to run
    }
    
    // Step 4: Switch to next thread
    current_thread = next;
    next->state = THREAD_RUNNING;
    
    if (old) {
        // Normal context switch
        switch_to_thread(&old->esp, next->esp);
    } else {
        // First thread ever - direct jump
        __asm__ volatile(
            "mov %0, %%esp\n"
            "popa\n"
            "iret\n"
            : : "r"(next->esp) : "memory"
        );
    }
}
```

### Why `pending_reap`?

**Critical Problem**: When a thread calls `thread_exit()`, it's still running on its own stack. If we free the stack immediately, we'll crash!

**Solution**: Deferred cleanup
1. Thread sets state to TERMINATED
2. Thread yields (still on its stack)
3. Scheduler switches away
4. **Next** `schedule()` call frees the old stack (we're now on a different stack)

---

## Thread Lifecycle

### Complete Lifecycle:

```
1. CREATION
   thread_create(entry_point)
   ├─> Allocate stack (4KB)
   ├─> Setup stack frame
   ├─> Allocate thread struct from pool
   └─> Return thread (state = READY)

2. SCHEDULING
   scheduler_add(thread)
   └─> Add to run queue (FIFO)

3. EXECUTION
   schedule() picks thread
   ├─> Set state = RUNNING
   ├─> switch_to_thread() switches to it
   └─> Thread runs its code

4. YIELDING (voluntary)
   thread_yield()
   ├─> Calls schedule()
   ├─> State = READY
   ├─> Added back to queue
   └─> Next thread runs

5. PREEMPTION (timer)
   Timer interrupt → schedule()
   ├─> Current thread state = READY
   ├─> Added back to queue
   └─> Next thread runs

6. TERMINATION
   thread_exit()
   ├─> Set state = TERMINATED
   ├─> Loop calling thread_yield()
   └─> Scheduler marks for cleanup

7. CLEANUP
   Next schedule() call
   ├─> Free stack memory
   ├─> Free thread struct (return to pool)
   └─> Thread completely removed
```

### Example: Command Thread Lifecycle

When you type a command in the terminal:

```
1. terminal_thread reads command
2. Creates command_thread via thread_create(command_thread_wrapper)
3. command_thread_wrapper runs in its own thread
4. Executes command (e.g., "cpuinfo")
5. Calls thread_exit()
6. Thread marked TERMINATED
7. Next schedule() frees resources
8. terminal_thread shows prompt again
```

---

## Stack Management

### Stack Allocator

The stack allocator manages **6 stacks of 4KB each** (24KB total):

```c
#define MAX_STACKS 6
#define STACK_SIZE_BYTES 4096  // 4KB per stack

// Stacks allocated after kernel in memory
#define STACK_BASE_ADDR ((uint32_t)((((uint32_t)&_kernel_end) + 0x1000 + 0xFFF) & ~0xFFF))
```

**Memory Layout**:
```
[Kernel Code/Data]
[Kernel End]
[Padding to page boundary]
[Stack 0: 4KB] ← STACK_BASE_ADDR
[Stack 1: 4KB]
[Stack 2: 4KB]
[Stack 3: 4KB]
[Stack 4: 4KB]
[Stack 5: 4KB]
```

### Stack Allocation Algorithm:

```c
void* stack_alloc(void) {
    for (int i = 0; i < MAX_STACKS; i++) {
        if (!stack_used[i]) {
            stack_used[i] = true;
            uint32_t stack_addr = STACK_BASE_ADDR + (i * STACK_SIZE_BYTES);
            uint32_t stack_top = stack_addr + STACK_SIZE_BYTES;
            stack_top = stack_top & ~15;  // Align to 16 bytes
            return (void*)stack_top;      // Return TOP of stack
        }
    }
    return 0;  // Out of stacks
}
```

**Key Points**:
- Stacks grow **downward** (high address → low address)
- Function returns **top** of stack (highest address)
- Stack pointer starts at top and decreases as functions are called
- 16-byte alignment required for some CPU operations

---

## Interrupt-Driven Scheduling

### Timer Setup

The LAPIC timer is configured to fire at **100 Hz** (100 times per second):

```c
lapic_timer_init(32, 100);  // Vector 32, 100 Hz frequency
```

### Timer Interrupt Flow:

```
1. LAPIC Timer fires
   └─> Interrupt vector 32 triggered

2. CPU saves state and jumps to isr32
   └─> In isr.S: isr_stub_timer

3. isr_stub_timer saves registers
   └─> Calls isr_handler()

4. isr_handler() processes interrupt
   ├─> Calls uptime_tick() (increments uptime counter)
   ├─> Increments schedule_counter
   └─> If schedule_counter >= 100:
       └─> Calls schedule() (preemptive switch!)

5. schedule() switches threads
   └─> Returns to isr_stub_timer

6. isr_stub_timer restores registers
   └─> iret returns to interrupted thread
```

### Why 100 Hz Timer?

- **100 Hz = 10ms per tick**
- **Schedule every 100 ticks = 1 second**
- Provides smooth preemption without excessive overhead
- Good balance between responsiveness and performance

### Keyboard Interrupt Flow:

```
1. Keyboard key pressed
   └─> IOAPIC routes to LAPIC
   └─> Interrupt vector 33 triggered

2. CPU jumps to isr33
   └─> In isr.S: isr_stub_keyboard

3. isr_stub_keyboard calls keyboard_handler()
   └─> Reads scan code from keyboard port
   └─> Stores in keyboard buffer

4. keyboard_input_thread (running in its own thread)
   └─> Reads from buffer
   └─> Processes keystrokes
   └─> Updates command_buffer
```

---

## Key Design Decisions

### 1. **Why Cooperative + Preemptive?**

- **Cooperative**: Threads can yield when convenient (e.g., waiting for I/O)
- **Preemptive**: Prevents one thread from hogging CPU
- **Best of both worlds**: Responsive and efficient

### 2. **Why Static Thread Pool?**

- No dynamic memory allocation needed
- Predictable memory usage
- Fast allocation (O(n) where n=12)
- No fragmentation issues

### 3. **Why Deferred Thread Cleanup?**

- Can't free stack while running on it
- `pending_reap` defers cleanup until safe
- Next `schedule()` call frees resources

### 4. **Why FIFO Scheduling?**

- Simple and predictable
- Fair (round-robin behavior)
- Low overhead
- Good for educational purposes

### 5. **Why Separate Stacks?**

- Each thread needs its own stack
- Prevents stack corruption between threads
- Allows threads to have deep call stacks
- Isolates thread execution context

---

## Threading System Summary

### Core Components:

1. **Thread Structure** (`thread.h`): Defines thread metadata
2. **Thread Creation** (`thread_create.c`): Creates threads with proper stack setup
3. **Scheduler** (`scheduler.c`): Manages run queue and context switching
4. **Context Switch** (`switch.asm`): Assembly code for switching between threads
5. **Stack Allocator** (`stack.c`): Manages thread stack memory
6. **Interrupt Handler** (`interrupts.c`): Timer-driven preemption

### Threading Flow:

```
Thread Creation → Add to Queue → Schedule → Execute → Yield/Preempt → Schedule → ...
                                                                    ↓
                                                              Terminate → Cleanup
```

### Key Functions:

- `thread_create()`: Create a new thread
- `thread_yield()`: Voluntarily give up CPU
- `thread_exit()`: Terminate current thread
- `schedule()`: Main scheduling function
- `switch_to_thread()`: Low-level context switch
- `scheduler_add()`: Add thread to run queue

---

## Current Limitations

1. **No Priority Scheduling**: All threads have equal priority
2. **No Sleep/Wake**: Threads can't sleep and wake later
3. **No Mutexes/Semaphores**: No synchronization primitives
4. **Limited Thread Count**: Max 12 threads (pool size)
5. **No SMP Support**: Single CPU only
6. **Simple Memory Model**: No virtual memory, paging, or protection

---

## Future Enhancements (Potential)

1. **Priority-based scheduling**
2. **Sleep/wake mechanisms**
3. **Mutexes and semaphores**
4. **Dynamic thread creation**
5. **SMP (multi-core) support**
6. **Virtual memory and paging**
7. **Process isolation**

---

This documentation covers the complete threading system of ASX OS. The system is designed to be educational, showing how a real OS implements threading at a low level.
