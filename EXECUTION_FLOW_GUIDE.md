# ASX OS - Complete Execution Flow Guide

This document provides a complete, execution-driven walkthrough of the ASX OS codebase, following the actual execution flow from BIOS boot to steady-state operation.

## Table of Contents

1. [Boot Sequence](#boot-sequence)
2. [Kernel Initialization](#kernel-initialization)
3. [Steady-State Execution](#steady-state-execution)
4. [Pointer and Memory Analysis](#pointer-and-memory-analysis)
5. [Using the Visualizer](#using-the-visualizer)

---

## Boot Sequence

### Step 1: BIOS Loads MBR

**File**: `boot/stage1/bootloader.asm`  
**Entry Point**: `start` (line 26)  
**Memory Location**: `0x7C00` (512 bytes)

**Execution Flow**:
```
BIOS → Loads boot sector from disk → 0x7C00
BIOS → Sets DL = boot drive number
BIOS → Sets CS:IP = 0x0000:0x7C00
CPU → Executes first instruction
```

**Key Variables**:
- `boot_drive` (static, 0x7C00+offset): Stores BIOS boot drive number
  - **Why not pointer**: Direct memory access in 16-bit real mode
  - **Lifetime**: Entire boot process
  - **Ownership**: Bootloader

- `dap` (static, 0x7C00+offset): Disk Address Packet structure
  - **Why pointer**: Passed to BIOS INT 13h via SI register
  - **Points to**: Static structure in boot sector
  - **Lifetime**: Function scope
  - **Ownership**: Bootloader

**Execution Steps**:
1. `cli` - Disable interrupts
2. `mov [boot_drive], dl` - Save boot drive (pointer to static data)
3. Setup segment registers (DS, ES, SS)
4. Setup stack pointer SP = 0x7C00
5. `sti` - Re-enable interrupts
6. Print 'B' via BIOS INT 0x10
7. Check INT 13h extensions
8. Load Stage 2 via INT 13h AH=42h (uses `dap` pointer)
9. Jump to Stage 2 at 0x7E00

### Step 2: Stage 2 Loader

**File**: `boot/stage2/loader.asm`  
**Entry Point**: `start` (line 11)  
**Memory Location**: `0x7E00`

**Execution Flow**:
```
Stage 1 → Jumps to 0x7E00
Stage 2 → Setup segments
Stage 2 → wait_for_key()
Stage 2 → load_kernel()
Stage 2 → Enter protected mode
Stage 2 → Jump to kernel
```

**Key Functions**:
- `wait_for_key()`: Waits for user input (ENTER/ESC)
- `load_kernel()`: Loads kernel from disk to 0x100000

**Memory Operations**:
- Kernel loaded to `0x100000` (1 MiB)
- Uses INT 13h extensions with DAP structure
- Copies kernel from temporary location to final location

### Step 3: Long Mode Switch

**File**: `boot/stage2/longmode.asm`  
**Function**: `enter_long_mode` (line 19)

**Execution Steps**:
1. Enable A20 line (port 0x92)
2. Setup page tables (identity map first 2 MiB)
3. Load PML4 into CR3
4. Enable PAE (CR4.PAE = 1)
5. Enable long mode (IA32_EFER.LME = 1)
6. Enable paging (CR0.PG = 1)
7. Far jump into 64-bit code segment

**Memory Layout**:
- Page tables at static locations (pml4_table, pdpt_table, pd_table)
- Identity mapped: 0x00000000 - 0x00200000
- APIC regions mapped: 0xFEC00000, 0xFEE00000

### Step 4: Kernel Entry

**File**: `kernel/arch/x86_64/entry.S`  
**Entry Point**: `_start` (line 19)

**Execution Steps**:
1. Setup page tables (identity map 16MB)
2. Enable PSE for 4MB pages
3. Load page directory into CR3
4. Enable paging
5. Setup stack pointer (16-byte aligned)
6. Push dummy return address
7. Call `kernel_entry()`

**Stack Setup**:
- Stack size: 16KB (STACK_SIZE = 16384)
- Stack location: `stack_top` variable (static)
- Stack pointer: ESP = stack_top (aligned to 16 bytes)

---

## Kernel Initialization

### Step 1: kernel_entry()

**File**: `kernel/core/kernel.c`  
**Function**: `kernel_entry()` (line 197)  
**Signature**: `void kernel_entry(void)`

**Parameters**: None  
**Return**: `void`  
**Stack Frame**: Kernel stack (16KB, setup in entry.S)

**Execution Flow**:
```
_start (entry.S)
  ↓
kernel_entry()
  ├─> tty_initialize()
  ├─> idt_init()
  ├─> lapic_init()
  ├─> Disable legacy PIC
  ├─> ioapic_init()
  ├─> keyboard_init()
  ├─> stack_init()
  ├─> scheduler_init()
  ├─> thread_create(keyboard_input_thread)
  │   └─> Returns: struct thread* (pointer to thread pool element)
  ├─> thread_create(terminal_thread)
  │   └─> Returns: struct thread* (pointer to thread pool element)
  ├─> scheduler_add(t_keyboard)
  ├─> scheduler_add(t_terminal)
  ├─> enable_scheduling()
  ├─> lapic_timer_init(32, 100)
  ├─> sti (enable interrupts)
  └─> Infinite hlt loop
```

**Key Pointer Operations**:
- `t_keyboard`: `struct thread*` returned by `thread_create()`
  - **Why pointer**: Points to thread structure in static pool
  - **Points to**: `thread_pool[i]` (static array)
  - **Lifetime**: Until thread exits
  - **Ownership**: Thread pool owns memory, variable holds reference

- `t_terminal`: Same as `t_keyboard`

### Step 2: thread_create()

**File**: `kernel/core/thread_create.c`  
**Function**: `thread_create()` (line 89)  
**Signature**: `struct thread* thread_create(void (*entry_point)(void))`

**Parameters**:
- `entry_point`: `void (*)(void)` - Function pointer
  - **Why pointer**: Points to function code in .text section
  - **Points to**: Function code (linker-managed)
  - **Lifetime**: Entire program lifetime
  - **Ownership**: Linker/kernel

**Return**:
- `struct thread*` - Pointer to thread structure
  - **Why pointer**: Points to thread in static pool
  - **Points to**: `thread_pool[i]`
  - **Lifetime**: Until thread_exit()
  - **Ownership**: Pool owns memory, caller gets reference

**Local Variables**:
- `stack_top`: `void*` - Pointer to allocated stack top
  - **Why pointer**: Points to dynamically allocated stack
  - **Points to**: 4KB stack allocated by `stack_alloc()`
  - **Lifetime**: Thread lifetime
  - **Ownership**: Stack allocator allocates, thread owns

- `sp`: `uint32_t*` - Stack pointer for frame setup
  - **Why pointer**: Used to setup initial stack frame
  - **Points to**: Stack memory (decremented)
  - **Lifetime**: Function scope
  - **Ownership**: Temporary

- `t`: `struct thread*` - Pointer to thread structure
  - **Why pointer**: Points to thread in pool
  - **Points to**: `thread_pool[i]`
  - **Lifetime**: Thread lifetime
  - **Ownership**: Thread pool

**Execution Steps**:
1. Initialize thread pool if needed (`init_thread_pool()`)
2. Allocate stack via `stack_alloc()` → returns `void*` to stack top
3. Cast to `uint32_t*` for frame setup
4. Setup initial stack frame (simulates interrupt return):
   - Push iret frame: EFLAGS, CS, EIP (entry_point)
   - Push popa frame: EDI, ESI, EBP, ESP, EBX, EDX, ECX, EAX
5. Allocate thread struct from pool → returns `struct thread*`
6. Initialize thread structure:
   - `t->esp = (uint32_t)sp` - Save stack pointer
   - `t->stack_base = (uint32_t)stack_top` - Save stack base
   - `t->state = THREAD_READY`
   - `t->tid = next_tid++`
   - `t->next = 0`
7. Return thread pointer

**Memory Operations**:
- `stack_alloc()`: Allocates 4KB stack
  - **Location**: After `_kernel_end` (calculated at compile time)
  - **Returns**: Pointer to stack top
  - **Freed by**: `stack_free()` when thread exits

- `alloc_thread_struct()`: Returns pointer to pre-allocated struct
  - **Location**: `thread_pool` array (static)
  - **Returns**: Pointer to existing struct
  - **Freed by**: `free_thread_struct()` when thread exits

### Step 3: scheduler_add()

**File**: `kernel/core/scheduler.c`  
**Function**: `scheduler_add()` (line 38)  
**Signature**: `void scheduler_add(struct thread* t)`

**Parameters**:
- `t`: `struct thread*` - Pointer to thread
  - **Why pointer**: Points to thread structure
  - **Points to**: Thread in pool or queue
  - **Lifetime**: Thread lifetime
  - **Ownership**: Scheduler manages queue, thread pool owns struct

**Execution Steps**:
1. Check if `t` is NULL → return early
2. Set `t->next = 0` (end of queue)
3. Set `t->state = THREAD_READY`
4. Add to run queue:
   - If queue empty: `run_queue_head = t`, `run_queue_tail = t`
   - Otherwise: `run_queue_tail->next = t`, `run_queue_tail = t`

**Pointer Operations**:
- `run_queue_head`: `static struct thread*` - Points to first thread
- `run_queue_tail`: `static struct thread*` - Points to last thread
- Threads linked via `next` pointer field

---

## Steady-State Execution

### Timer Interrupt Flow

**File**: `kernel/arch/x86_64/interrupts.c`  
**Function**: `isr_handler()` (line 12)

**Execution Flow**:
```
LAPIC Timer → Fires interrupt (vector 32)
  ↓
isr32 (isr.S)
  ↓
isr_stub_timer
  ├─> Save registers (pusha, push segment registers)
  ├─> Call isr_handler(frame*)
  │   ├─> Check interrupt number
  │   ├─> If timer (32):
  │   │   ├─> uptime_tick()
  │   │   ├─> schedule_counter++
  │   │   ├─> If counter >= 100:
  │   │   │   └─> schedule()
  │   │   └─> lapic_send_eoi()
  │   └─> Return
  ├─> Restore registers
  └─> iret (return to interrupted code)
```

**Key Pointers**:
- `frame`: `struct interrupt_frame*` - Points to interrupt frame on stack
  - **Why pointer**: Points to stack-allocated frame
  - **Points to**: Stack memory (pushed by ISR stub)
  - **Lifetime**: Function scope
  - **Ownership**: Stack (automatic)

### Context Switch Flow

**File**: `kernel/core/scheduler.c`  
**Function**: `schedule()` (line 81)

**Execution Steps**:
1. Check if scheduling enabled
2. Reap terminated threads (free stacks)
3. Handle current thread:
   - If RUNNING: Set to READY, add back to queue
   - If TERMINATED: Mark for reaping
4. Pick next thread from queue
5. Switch context via `switch_to_thread()`

**File**: `kernel/core/switch.asm`  
**Function**: `switch_to_thread()` (line 18)

**Parameters** (via stack):
- `old_esp`: `uint32_t*` - Pointer to save location
  - **Why pointer**: Points to thread structure's esp field
  - **Points to**: `old->esp` field
  - **Lifetime**: Function scope
  - **Ownership**: Thread structure owns field

- `new_esp`: `uint32_t` - New stack pointer value
  - **Why not pointer**: Direct value, not a pointer
  - **Value**: `next->esp` from thread structure

**Execution Steps**:
1. Get parameters from stack (before modifying ESP)
2. Save current thread state:
   - `pushf` - Save EFLAGS
   - `push cs` - Save CS
   - `push .return_point` - Save return address
   - `pusha` - Save all registers
3. Save ESP to old thread: `mov [eax], esp`
4. Switch stacks: `mov esp, edx`
5. Restore new thread state:
   - `popa` - Restore registers
   - `iret` - Restore CS, EIP, EFLAGS (jumps to new thread)

---

## Pointer and Memory Analysis

### Thread Structure

**File**: `kernel/core/thread.h`  
**Definition**: `struct thread` (line 16)

```c
struct thread {
    uint32_t esp;              // Stack pointer (value, not pointer)
    uint32_t stack_base;       // Stack base address (value)
    thread_state_t state;      // Current state (enum value)
    uint32_t tid;              // Thread ID (value)
    struct thread* next;        // Next thread in queue (POINTER)
};
```

**Pointer Fields**:
- `next`: `struct thread*`
  - **Why pointer**: Links threads in queue (linked list)
  - **Points to**: Next thread structure in queue
  - **Lifetime**: While thread is in queue
  - **Ownership**: Queue manages links, pool owns structures

**Non-Pointer Fields**:
- `esp`, `stack_base`: Values, not pointers (stored addresses)
- `state`, `tid`: Enum and integer values

### Stack Allocation

**File**: `kernel/core/stack.c`  
**Function**: `stack_alloc()` (line 29)

**Return**: `void*` - Pointer to stack top
- **Why pointer**: Points to allocated memory
- **Points to**: 4KB stack region
- **Location**: After `_kernel_end` (calculated: `STACK_BASE_ADDR + i * 4096`)
- **Lifetime**: Until `stack_free()` called
- **Ownership**: Stack allocator manages, thread uses

**Memory Layout**:
```
[kernel_end]
[Padding to page boundary]
[Stack 0: 4KB] ← STACK_BASE_ADDR
[Stack 1: 4KB]
[Stack 2: 4KB]
...
[Stack 5: 4KB]
```

### Thread Pool

**File**: `kernel/core/thread_create.c`  
**Definition**: `static struct thread thread_pool[THREAD_POOL_SIZE]` (line 14)

- **Why static array**: Pre-allocated, no dynamic allocation
- **Size**: 12 threads
- **Location**: Static data section
- **Lifetime**: Entire runtime
- **Ownership**: Thread creation system

**Usage**:
- `alloc_thread_struct()`: Returns pointer to unused element
- `free_thread_struct()`: Marks element as unused
- Threads hold pointers to pool elements, not copies

---

## Using the Visualizer

The React visualizer provides an interactive way to explore the execution flow:

1. **Start the visualizer**:
   ```bash
   cd execution-visualizer
   npm install
   npm start
   ```

2. **Navigate views**:
   - **Execution Flow**: See the complete boot and initialization sequence
   - **Pointer Analysis**: View all pointers with detailed analysis
   - **Memory View**: Visualize memory layout

3. **Select nodes**: Click on any execution block to see detailed information in the sidebar

4. **Expand sections**: Click section headers to expand/collapse

---

## Key Takeaways

1. **Execution is linear**: Boot → Init → Steady State
2. **Pointers are used for**:
   - Function pointers (code references)
   - Data structures (threads, queues)
   - Dynamic allocation (stacks)
   - Passing by reference (avoid copying)

3. **Memory management**:
   - Static pools for threads (no malloc)
   - Stack allocator for thread stacks
   - No heap allocation
   - Clear ownership rules

4. **Context switching**:
   - Saves all registers
   - Switches stack pointer
   - Restores new thread's state
   - Uses assembly for precise control

This guide provides the foundation for understanding the complete execution flow. Use the visualizer to explore interactively!
