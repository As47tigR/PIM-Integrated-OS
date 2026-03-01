/**
 * Extremely detailed purpose descriptions for every function in the ASX OS codebase.
 * Each entry explains what the function does and how it does it, in complete English sentences.
 */

export const DETAILED_PURPOSES = {
  tty_initialize: `tty_initialize prepares the VGA text mode display for use. It sets the cursor position to the top-left corner (row 0, column 0). It sets the default text color to white on black (0x0F). Then it loops through every character position on the 80×25 screen (2000 positions total) and writes a space character with the current color to each position. It does this by calling vga_entry for each cell, which builds a 16-bit VGA entry: the low byte holds the ASCII character and the high byte holds the color attribute. The result is written to the VGA buffer at physical address 0xB8000, which is memory-mapped I/O: the VGA hardware reads this region to display the screen. This clears the entire screen and makes it ready for text output.`,

  tty_clear: `tty_clear clears the screen and resets the cursor. It does exactly the same work as tty_initialize: it resets the cursor row and column to 0, then loops through all 80×25 positions and writes a space character to each. It is called from kernel_entry right after tty_initialize (redundant but safe) and from terminal_thread when the user wants to clear the screen before showing the welcome banner.`,

  tty_write: `tty_write outputs a null-terminated string to the VGA display. It loops through each character in the string until it hits the null terminator. For each character, it calls tty_putc. tty_putc handles newlines, backspaces, and regular characters; it writes to the VGA buffer and may call tty_scroll if the screen fills. So tty_write is the main entry point for text output: everything that appears on screen (boot messages, prompts, command output) goes through tty_write.`,

  vga_entry: `vga_entry creates a single 16-bit VGA text mode cell. It takes a character and a color byte. The low byte of the result is the character (e.g. space = 0x20). The high byte is the color (e.g. 0x0F = white foreground, black background). It does this by bitwise OR: (uint16_t)ch | ((uint16_t)color << 8). This format is what the VGA hardware expects: each cell in the 80×25 screen is stored as a 16-bit value at address 0xB8000 + (row*80 + col)*2. vga_entry is called for every character written to the screen (including spaces when clearing).`,

  tty_putc: `tty_putc writes one character to the VGA display. If the character is a newline, it resets the column to 0, increments the row, and calls tty_scroll if the cursor would go past the bottom. If it is a backspace, it decrements the column (if possible) and overwrites the current cell with a space. For a normal character, it writes the character to the current position using vga_entry, then advances the column. If the column reaches 80, it wraps to the next line and may scroll. tty_putc is the low-level function that actually updates the VGA buffer and cursor state.`,

  tty_scroll: `tty_scroll moves the screen contents up by one line. It copies each line (rows 1 through 24) into the line above it by copying 80 cells from vga_buffer[y*80+x] to vga_buffer[(y-1)*80+x]. Then it clears the last line (row 24) by writing spaces to every position. Finally it sets the cursor row to the last line so the next character appears there. It is called from tty_putc when the user types past the bottom of the screen.`,

  tty_set_color: `tty_set_color changes the current text color attribute. It stores the new color in the static t_color variable. All subsequent characters written by tty_putc or tty_write will use this color until it is changed again. The color byte uses the low 4 bits for foreground and the high 4 bits for background (e.g. 0x0F = white on black).`,

  idt_init: `idt_init sets up the Interrupt Descriptor Table (IDT) so the CPU knows where to jump when an interrupt or exception occurs. It first fills the idtp structure with the size of the IDT (2047) and the address of the idt array. It clears all 256 entries in the idt. Then it installs four handlers: vector 0 for divide-by-zero (isr0), vector 14 for page fault (isr14), vector 32 for the timer (isr32), and vector 33 for the keyboard (isr33). For each, it calls idt_set_gate to write the handler address (split into low and high 16 bits), the code segment selector (0x08), and the flags (0x8E = interrupt gate, present). Finally it calls idt_load, which executes the LIDT instruction to load the IDT pointer into the CPU. After this, the CPU can handle interrupts.`,

  idt_set_gate: `idt_set_gate writes one entry into the IDT. It takes the vector number, the 32-bit address of the handler, the code segment selector, and the type flags. It splits the handler address into offset_low (bits 0–15) and offset_high (bits 16–31) and stores them in the idt entry. It also stores the selector and the type_attr (0x8E = interrupt gate, DPL 0, present). The CPU uses this entry when the corresponding interrupt fires: it loads the selector and offset into CS:EIP and jumps to the handler.`,

  idt_load: `idt_load is an assembly function that loads the IDT into the CPU. It takes the address of the idtp structure (which holds the limit and base of the IDT). It executes mov 4(%esp), %eax to get the parameter, then lidt (%eax) to load the IDTR register. The CPU reads 6 bytes from that address: 2 bytes for the limit and 4 bytes for the base. After LIDT, the CPU uses this IDT for all interrupts and exceptions.`,

  lapic_init: `lapic_init initializes the Local APIC (Advanced Programmable Interrupt Controller) on the current CPU. It first checks cpu_has_apic to ensure the CPU supports APIC. It then calls get_lapic_base to read the IA32_APIC_BASE MSR and get the physical address of the LAPIC. It stores this as a pointer to the memory-mapped region. It enables the LAPIC by setting the enable bit in the MSR via enable_lapic_msr. It writes to the Spurious Interrupt Vector Register to enable the APIC and set the vector. It masks all LVT entries (timer, LINT0, LINT1, error, performance) so no spurious interrupts fire. It clears the task priority and the error status register. After this, the LAPIC is ready but the timer is disabled until lapic_timer_init is called.`,

  cpu_has_apic: `cpu_has_apic checks whether the CPU supports the APIC. It executes the CPUID instruction with EAX=1. The result in EDX has bit 9 set if the APIC is present. It returns true if the bit is set, false otherwise. This is used before initializing the LAPIC to avoid touching unsupported hardware.`,

  get_lapic_base: `get_lapic_base reads the IA32_APIC_BASE Model Specific Register (MSR 0x1B). This MSR holds the physical base address of the Local APIC. It masks the result to get the page-aligned base (bits 12–35) and returns it. The LAPIC is accessed via memory-mapped I/O at this address (typically 0xFEE00000).`,

  enable_lapic_msr: `enable_lapic_msr enables the Local APIC by setting the enable bit in the IA32_APIC_BASE MSR. It reads the MSR, sets the enable bit, and writes it back with WRMSR. Until this is done, the LAPIC is disabled and will not respond to interrupts.`,

  lapic_write: `lapic_write writes a 32-bit value to a LAPIC register. The LAPIC is memory-mapped: each register is at base + (register_offset/4). It stores the value at that address. It includes a memory barrier so the write is not reordered. It is used to configure the spurious vector, timer, LVT entries, task priority, and error status.`,

  lapic_read: `lapic_read reads a 32-bit value from a LAPIC register. It loads from the memory-mapped address. It is used for verification (e.g. checking that INIT_COUNT was written correctly) and for reading the current timer count.`,

  lapic_send_eoi: `lapic_send_eoi sends an End-Of-Interrupt to the LAPIC. It writes 0 to the EOI register (0xB0). The CPU requires this after handling an interrupt so the LAPIC knows the interrupt has been processed and can deliver the next one. It is called at the end of the timer and keyboard interrupt handlers.`,

  lapic_timer_init: `lapic_timer_init configures the LAPIC timer to fire periodically. It masks the timer first, then sets the divide configuration (divide by 16). It sets the LVT timer entry to periodic mode with the given vector (32). It calculates the count value for the desired frequency (e.g. 100 Hz for 10 ms ticks). It writes the count to the INIT_COUNT register, which copies to CURRENT_COUNT and starts the countdown. In periodic mode, when CURRENT_COUNT reaches 0, it reloads from INIT_COUNT and fires an interrupt. It unmasks the timer to start it. After this, the timer fires at the specified rate (e.g. 100 times per second).`,

  'ioapic_init': `ioapic_init sets up the I/O APIC, which routes hardware interrupts (keyboard, etc.) to the CPU. It sets the base address to the default (0xFEC00000). It reads the version register to get the number of redirection entries. It masks all entries first. Then it enables IRQ0 (timer) and IRQ1 (keyboard) by calling ioapic_enable_irq for each. For each, it writes the vector number, delivery mode, destination mode, polarity, trigger mode, and destination CPU into the redirection table. After this, the IRQs are routed to the CPU and will trigger the corresponding interrupt vectors.`,

  ioapic_read: `ioapic_read reads a 32-bit value from an I/O APIC register. The I/O APIC uses indirect access: you write the register number to the index register (offset 0), then read the value from the data register (offset 0x10). It is used to read the version, ID, and redirection entries.`,

  ioapic_write: `ioapic_write writes a 32-bit value to an I/O APIC register. It uses the same indirect access: write the register number to the index register, then write the value to the data register. It is used to configure the redirection table and enable or mask IRQs.`,

  ioapic_set_irq: `ioapic_set_irq writes a single redirection table entry. Each entry is 64 bits and spans two registers. It writes the high 32 bits (destination) first, then the low 32 bits (vector, delivery mode, flags, mask). It is called by ioapic_enable_irq and when masking entries.`,

  ioapic_enable_irq: `ioapic_enable_irq enables a specific IRQ and routes it to a vector and CPU. It builds a 64-bit entry with the vector, fixed delivery mode, physical destination mode, active-high polarity, edge trigger, and unmasked. It sets the destination to the given CPU APIC ID. It calls ioapic_set_irq to write the entry. After this, when the hardware fires that IRQ, the CPU receives the specified vector.`,

  keyboard_init: `keyboard_init prepares the PS/2 keyboard for use. It waits for the keyboard controller to be ready (status port 0x64, input buffer empty). It sends the command 0xAE to enable the first PS/2 port. It reads the current command byte (0x20) and modifies it to enable bit 0 (IRQ1) and bit 6 (translation). It writes the command byte back (0x60). It sends 0xF4 to the keyboard to enable scanning. After this, key presses will generate interrupts on IRQ1.`,

  keyboard_handler: `keyboard_handler runs when a key is pressed or released. It reads the scancode from port 0x60. It checks the high bit for key release. It updates shift, ctrl, alt, and capslock state. For key press (not release), it converts the scancode to ASCII using lookup tables and applies capslock. If the result is a printable character, it calls buffer_put to put it in the ring buffer. It then calls lapic_send_eoi. The terminal thread and keyboard input thread read from the buffer via keyboard_getchar.`,

  buffer_put: `buffer_put adds a character to the keyboard ring buffer. It computes the next write position. If the buffer is not full (next != read), it stores the character and advances the write position. It is called from keyboard_handler in interrupt context.`,

  buffer_get: `buffer_get removes and returns the next character from the keyboard buffer. If the buffer is empty (read == write), it returns 0. Otherwise it reads the character, advances the read position, and returns it. It is called from keyboard_getchar.`,

  keyboard_getchar: `keyboard_getchar returns the next character from the keyboard buffer if available. It first tries buffer_get. If the buffer is empty, it falls back to keyboard_getchar_poll. It returns 0 if no key is available.`,

  stack_init: `stack_init initializes the stack allocator. It marks all stack slots as free by setting each entry in the stack_used array to false. The stack allocator reserves a fixed number of 4KB regions after _kernel_end. Each thread gets one stack when created. stack_init is called once at boot before any threads are created.`,

  stack_alloc: `stack_alloc allocates one 4KB stack for a new thread. It finds the first free slot in the stack_used array. It marks it as used and returns the address of the top of that region (the stack grows down). If no slots are free, it returns null. The allocated stack is freed when the thread exits via stack_free.`,

  stack_free: `stack_free returns a stack slot to the allocator. It marks the corresponding slot in stack_used as free. It is called by reap_thread when a terminated thread is cleaned up.`,

  scheduler_init: `scheduler_init prepares the run queue and scheduler state. It sets run_queue_head and run_queue_tail to null. It sets current_thread to null. It sets pending_reap to null. It sets scheduling_enabled to false. No threads are runnable until scheduler_add and enable_scheduling are called.`,

  scheduler_add: `scheduler_add adds a thread to the run queue. It sets the thread's next pointer to null. If the queue is empty, it sets both head and tail to the thread. Otherwise it appends to the tail and updates the tail. The thread will be picked by scheduler_pick_next when it is its turn.`,

  scheduler_pick_next: `scheduler_pick_next selects the next thread to run. It dequeues from the head of the run queue. If the dequeued thread is terminated (THREAD_TERMINATED), it calls reap_thread to free it and continues to the next. It returns the first runnable thread, or null if the queue is empty.`,

  enable_scheduling: `enable_scheduling sets scheduling_enabled to true. After this, the scheduler will switch threads when schedule is called (from thread_yield or the timer interrupt). Before this, schedule returns immediately without switching.`,

  schedule: `schedule performs a context switch. It returns early if scheduling is disabled. It gets the current thread and the next thread from scheduler_pick_next. If there is no next thread, it returns. If the next thread is the same as the current, it returns. It sets the current thread to READY. It calls switch_to_thread with the old stack pointer and the new thread's stack pointer. switch_to_thread saves the current CPU state, switches to the new stack, and restores the new thread's state. When it returns, we are running the new thread. It sets the new thread to RUNNING and updates current_thread. It reaps any pending terminated thread.`,

  thread_create: `thread_create creates a new thread and prepares it to run a function. It calls init_thread_pool to ensure the pool is ready. It calls stack_alloc to get a 4KB stack. It calls alloc_thread_struct to get a thread struct from the pool. It sets the thread's stack_base and esp. It builds an initial stack frame that mimics an interrupt return: it pushes the entry point as the return address, then zeros for the rest of the iret frame (CS, EFLAGS, etc.), then the general registers. When the thread is first switched to, it will "return" from this fake interrupt into the entry point. It sets the thread state to READY and returns the thread pointer. The caller must add it to the scheduler with scheduler_add.`,

  init_thread_pool: `init_thread_pool marks all thread structs in the static pool as free. It is called by thread_create before the first allocation. The pool is a fixed array of thread structs; init_thread_pool ensures each thread's state is reset so it can be allocated.`,

  alloc_thread_struct: `alloc_thread_struct returns an unused struct thread from the pool. It scans the pool for a thread. It returns the first one it finds. It is called by thread_create. The caller must eventually call free_thread_struct when the thread exits.`,

  free_thread_struct: `free_thread_struct returns a thread struct to the pool. It is called by reap_thread after a thread has terminated. The struct can be reused for a new thread.`,

  reap_thread: `reap_thread cleans up a terminated thread. It calls stack_free to free the thread's stack. It calls free_thread_struct to return the thread struct to the pool. It is called by the scheduler when it encounters a thread in THREAD_TERMINATED state or when it processes pending_reap.`,

  switch_to_thread: `switch_to_thread is an assembly function that performs the actual context switch. It saves the current CPU state (EFLAGS, CS, EIP, general registers) onto the current stack. It stores the current stack pointer into the old thread's esp field. It loads the new thread's stack pointer into ESP. It restores the new thread's registers and executes IRET. IRET pops the saved state and "returns" into the new thread. The CPU is now running the new thread.`,

  thread_yield: `thread_yield voluntarily gives up the CPU. It calls schedule. The scheduler picks the next runnable thread and switches to it. When the current thread runs again, execution continues after the schedule call. It is used for cooperative multitasking.`,

  thread_exit: `thread_exit terminates the current thread. It sets the thread state to THREAD_TERMINATED. It then loops calling thread_yield. The scheduler will eventually pick another thread and, when it encounters this thread again, it will call reap_thread to free the stack and thread struct. The thread never returns from thread_exit.`,

  uptime_tick: `uptime_tick is called every time the timer interrupt fires. It increments uptime_ticks. Every 100 ticks it increments uptime_seconds. This is used by the uptime command to show how long the system has been running.`,

  isr_handler: `isr_handler is the C handler for all interrupts. It receives a pointer to the interrupt frame (which holds the interrupt number and saved registers). If the interrupt is 32 (timer), it calls uptime_tick, increments a schedule counter, and if the counter reaches 100 it calls schedule to possibly switch threads. It then calls lapic_send_eoi. If the interrupt is 33 (keyboard), it calls keyboard_handler and lapic_send_eoi. For other vectors it would handle them similarly. It returns to the assembly stub that restores registers and executes IRET.`,

  isr32: `isr32 is the assembly entry point for the timer interrupt (vector 32). It disables interrupts and pushes a fake error code and the interrupt number. It jumps to the common timer stub which saves all registers, sets up the kernel data segment, and calls isr_handler.`,

  isr33: `isr33 is the assembly entry point for the keyboard interrupt (vector 33). It is similar to isr32: it pushes the interrupt number and jumps to the keyboard stub. The stub saves registers and calls keyboard_handler.`,

  isr_stub_timer: `isr_stub_timer is the common code for the timer interrupt. It saves all general-purpose registers with pusha. It saves the segment registers. It loads the kernel data segment. It pushes the stack pointer (which points to the interrupt frame) and calls isr_handler. When isr_handler returns, it restores the segment registers and general registers, adjusts the stack, re-enables interrupts, and executes IRET to return to the interrupted code.`,

  isr_stub_keyboard: `isr_stub_keyboard is the common code for the keyboard interrupt. It behaves like isr_stub_timer: it saves registers, calls keyboard_handler, then restores and returns with IRET.`,

  keyboard_input_thread: `keyboard_input_thread is a thread that runs in a loop. It calls keyboard_getchar to get the next character. If a character is available, it handles newline (ends the command and sets command_ready), backspace (decrements position and erases), or printable characters (adds to command_buffer and echoes). It calls thread_yield to let other threads run, then spins briefly. It runs forever, collecting keyboard input for the shell.`,

  terminal_thread: `terminal_thread is the main shell thread. It waits for the system to stabilize with a long spin. It calls commands_init. It clears the screen and prints the welcome banner. It calls terminal_prompt to show "ASX> ". In its loop, it checks if command_ready is set and no command is executing. If so, it copies the command to a slot, creates a command thread with thread_create, adds it to the scheduler, and waits for command_executing to become false. When the command finishes, it shows the prompt again. It yields between iterations.`,

  command_thread_wrapper: `command_thread_wrapper runs in a thread created for each command. It takes a copy of the command pointer from current_cmd_slot. It calls commands_execute to run the command. It sets command_executing to false to signal the terminal thread. It calls thread_exit to terminate the thread. The scheduler will reap it.`,

  commands_init: `commands_init initializes the command system. In the current code it does nothing. It could register command handlers or prepare data structures.`,

  commands_execute: `commands_execute parses the input string and runs the matching command. It skips leading whitespace. It extracts the command name (characters until space or end). It compares against the commands array. If it finds a match, it calls the handler with the rest of the string as arguments. If no match, it prints "Unknown command".`,

  next_cmd_slot: `next_cmd_slot returns a pointer to the next command buffer slot. It uses a round-robin or static array of slots. Each command gets its own slot so the terminal thread can copy the command there before creating the command thread, avoiding races.`,

  kstrcpy: `kstrcpy copies a string from source to destination. It is used to copy the command string into the slot before spawning the command thread. This gives the command thread its own copy so the keyboard thread can start typing the next command.`,

  terminal_prompt: `terminal_prompt writes "ASX> " to the screen. It is called by terminal_thread after each command finishes to show the user that the shell is ready for more input.`,

  outb: `outb writes one byte to an x86 I/O port. It uses the OUTB instruction. It is used to configure the PIC (mask ports 0x21 and 0xA1), the keyboard controller (0x64, 0x60), and other hardware.`,

  inb: `inb reads one byte from an x86 I/O port. It uses the INB instruction. It is used to read keyboard scancodes (0x60), keyboard status (0x64), and other hardware registers.`,

  kernel_entry: `kernel_entry is the main kernel entry point called by the bootloader. It performs all boot-time initialization in sequence: it initializes the VGA display with tty_initialize and tty_clear, prints boot messages with tty_write, sets up the IDT with idt_init, initializes the LAPIC with lapic_init, disables the legacy PIC by masking all interrupts on ports 0xA1 and 0x21, initializes the I/O APIC with ioapic_init, initializes the keyboard with keyboard_init, sets up the stack allocator with stack_init, initializes the scheduler with scheduler_init, creates the keyboard_input_thread and terminal_thread with thread_create, adds both to the run queue with scheduler_add, enables scheduling with enable_scheduling, starts the LAPIC timer with lapic_timer_init at 100 Hz, and enables interrupts with the STI instruction. After that it enters an infinite HLT loop; the timer and keyboard interrupts drive the system and the terminal thread provides the shell.`,

  command_thread_wrapper: `command_thread_wrapper runs in a dedicated thread created for each shell command. It reads the command string from current_cmd_slot (which was set by terminal_thread before creating this thread), calls commands_execute to parse and run the command, sets command_executing to false to signal the terminal thread that the command is done, then calls thread_exit to terminate. The scheduler will eventually reap this thread (free its stack and thread struct). This design ensures each command has its own copy of the input and the terminal thread never overwrites a command while it is running.`,

  keyboard_getchar_poll: `keyboard_getchar_poll checks if a key is available by reading the keyboard controller status port (0x64). If bit 0 is set (output buffer full), it reads the scancode from port 0x60, updates shift/ctrl/alt/capslock state, converts the scancode to ASCII using lookup tables, and returns the character. It returns 0 if no key is available. It is used as a fallback when interrupt-driven input is not working, and is called from keyboard_getchar when the ring buffer is empty.`,

  keyboard_getchar_blocking: `keyboard_getchar_blocking blocks until a key is pressed. It loops calling keyboard_getchar; if no character is available it executes HLT to save power. It returns the first character received. It is used when the program must wait for user input before continuing.`,

  keyboard_clear_buffer: `keyboard_clear_buffer discards all pending characters in the keyboard ring buffer. It sets buffer_read_pos equal to buffer_write_pos, effectively marking the buffer as empty. Any characters that were in the buffer are lost. It is used to clear stale input before reading a fresh line or command.`,

  keyboard_has_input: `keyboard_has_input returns true if the keyboard buffer has at least one character available to read. It compares buffer_read_pos and buffer_write_pos; if they differ, the buffer is non-empty. It allows non-blocking checks before calling keyboard_getchar.`,

  tty_write_hex: `tty_write_hex outputs a 32-bit value in hexadecimal to the VGA display. It extracts each nibble (4 bits) from the value, converts it to a hex digit ('0'-'9' or 'A'-'F'), and writes it via tty_putc. It typically outputs 8 hex digits (e.g. 0x00000000). It is used for debugging and for commands that display memory addresses or register values.`,

  commands_list_all: `commands_list_all prints a list of all registered shell commands to the screen. It iterates over the commands array and for each command it writes the command name and its help text via tty_write. It is called when the user runs the "help" or "helpme" command.`,

  disable_scheduling: `disable_scheduling sets scheduling_enabled to false. After this, calls to schedule return immediately without switching threads. The current thread keeps running until scheduling is re-enabled. It is used when the kernel needs to perform critical operations without being preempted.`,

  lapic_get_id: `lapic_get_id reads the Local APIC ID from the LAPIC ID register. The LAPIC ID uniquely identifies the CPU core in a multi-processor system. It is used for routing interrupts to specific CPUs and for debugging.`,

  lapic_timer_oneshot: `lapic_timer_oneshot configures the LAPIC timer for a single-shot interrupt. It sets the timer to one-shot mode, programs the count value, and starts it. When the count reaches zero, one interrupt fires and the timer stops. It is used for precise delays or one-time events.`,

  lapic_timer_stop: `lapic_timer_stop stops the LAPIC timer by masking it in the LVT timer entry. No more timer interrupts will fire until the timer is reconfigured and unmasked.`,

  ioapic_disable_irq: `ioapic_disable_irq disables a specific IRQ in the I/O APIC by setting the mask bit in the redirection table entry. After this, that IRQ will not be delivered to the CPU. It is the inverse of ioapic_enable_irq.`,

  ioapic_get_max_redirects: `ioapic_get_max_redirects reads the I/O APIC version register and extracts the maximum redirection entry index. It returns how many IRQs the I/O APIC can route (typically 24). It is used when iterating over or configuring all redirection entries.`,

  isr0: `isr0 is the assembly entry point for the divide-by-zero exception (vector 0). When the CPU executes a division instruction that results in divide by zero, it pushes an error code and the vector number, then jumps to isr0. The handler typically saves state, reports the error (or panics), and halts. In a minimal kernel it may just halt.`,

  isr14: `isr14 is the assembly entry point for the page fault exception (vector 14). When the CPU accesses a virtual address that is not mapped or violates permissions, it pushes an error code (containing the fault address and cause) and the vector number, then jumps to isr14. The handler can inspect the error code to determine the faulting address and whether it was a read, write, or instruction fetch. It may panic or attempt to fix the fault (e.g. copy-on-write).`,

  'Disable legacy PIC': `Disable legacy PIC disables the legacy 8259 Programmable Interrupt Controller so it does not conflict with the APIC. The kernel writes 0xFF to the slave mask register (port 0xA1) and the master mask register (port 0x21). This masks all 16 IRQs on both PIC chips. After this, the I/O APIC handles all hardware interrupts. This step is required because on x86 both the PIC and APIC can be present; leaving the PIC active can cause spurious interrupts or conflicts.`,

  sti: `sti is the x86 STI (Set Interrupt Flag) instruction. It sets the IF bit in the EFLAGS register, enabling maskable hardware interrupts. After STI is executed, the CPU will respond to interrupts (timer, keyboard, etc.). The kernel calls STI at the end of boot once the IDT, LAPIC, I/O APIC, and timer are initialized. Before STI, the system runs with interrupts disabled; after STI, the timer fires periodically and drives preemptive multitasking.`,

  strlen: `strlen returns the length of a null-terminated string. It counts characters until it finds the null terminator. It is used when copying strings, allocating buffers, or comparing strings.`,

  strcmp: `strcmp compares two null-terminated strings lexicographically. It returns a negative value if the first string is less than the second, zero if equal, or positive if greater. It is used to match command names and for string sorting.`,

  starts_with: `starts_with returns true if the given string begins with the given prefix. It compares character by character; if the prefix is exhausted without a mismatch, it returns true. It is used to parse commands with arguments (e.g. "help" vs "helpme").`,

  skip_whitespace: `skip_whitespace returns a pointer to the first non-whitespace character in the string. It skips spaces and tabs. It is used when parsing command arguments to find the start of the first argument.`,

  'Timer Interrupt Flow': `The Timer Interrupt Flow is the steady-state path taken when the LAPIC timer fires. Every 10 ms (at 100 Hz) the timer counter reaches zero and the LAPIC generates interrupt vector 32. The CPU saves its state and jumps to isr32, which pushes the interrupt number and jumps to isr_stub_timer. The stub saves all registers, loads the kernel data segment, and calls isr_handler. isr_handler increments uptime_tick, increments a schedule counter, and every 100 ticks calls schedule to possibly switch threads. It then sends an EOI to the LAPIC. The stub restores registers and executes IRET to return to the interrupted code. This flow drives preemptive multitasking and the system uptime.`,

  'Keyboard Interrupt Flow': `The Keyboard Interrupt Flow is the steady-state path taken when a key is pressed or released. The keyboard controller sends a scancode; the I/O APIC routes IRQ1 to the CPU as vector 33. The CPU jumps to isr33, which pushes the interrupt number and jumps to isr_stub_keyboard. The stub saves registers and calls keyboard_handler. keyboard_handler reads the scancode from port 0x60, updates modifier state (shift, ctrl, alt, capslock), converts the scancode to ASCII, and puts the character in the ring buffer via buffer_put. It sends an EOI and returns. The stub restores registers and executes IRET. The keyboard_input_thread reads from the buffer via keyboard_getchar and echoes characters to the screen.`,

  'Thread Execution Flow': `The Thread Execution Flow describes how threads run under the scheduler. The scheduler maintains a run queue of ready threads. When schedule is called (from thread_yield or the timer interrupt), it dequeues the next thread with scheduler_pick_next. If that thread is terminated, it reaps it (frees stack and thread struct) and continues. Otherwise it calls switch_to_thread to save the current CPU state onto the old thread's stack, load the new thread's stack pointer, and restore the new thread's registers. Execution continues in the new thread. When a thread calls thread_yield, it voluntarily gives up the CPU; when the timer fires, the kernel preempts the thread. Threads run until they yield, are preempted, or call thread_exit.`,
};
