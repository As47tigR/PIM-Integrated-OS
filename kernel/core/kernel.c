/* kernel/core/kernel.c - FIXED VERSION */
#include <kernel/kernel.h>
#include <kernel/tty.h>
#include "../arch/x86_64/idt.h"
#include "../arch/x86_64/ioapic.h"
#include "../arch/x86_64/lapic.h"
#include "../arch/x86_64/io.h"
#include "../drivers/keyboard.h"
#include "../core/thread.h"
#include "../core/scheduler.h"
#include "../core/stack.h"
#include "../core/commands.h"

/* External scheduling control */
extern void enable_scheduling(void);
extern void disable_scheduling(void);

/* Declared in thread_create.c - tracks the running thread */
extern struct thread* current_thread;

/* Terminal state */
#define MAX_COMMAND_LENGTH 256
static volatile char command_buffer[MAX_COMMAND_LENGTH];
static volatile int  command_pos    = 0;
static volatile bool command_ready  = false;
static volatile bool command_executing = false;

/*
 * Command argument slots - each command thread gets its OWN copy of the
 * command string so there is no race between terminal_thread overwriting
 * pending_command and the command thread reading it.
 *
 * We use a simple ring of slots. With a pool of 12 threads and only one
 * command running at a time this will never wrap unsafely, but the ring
 * makes it robust even if you later allow concurrent commands.
 */
#define CMD_SLOT_COUNT 4
static char cmd_slots[CMD_SLOT_COUNT][MAX_COMMAND_LENGTH];
static int  cmd_slot_index = 0;  /* next slot to hand out */

/*
 * Each command thread receives a pointer to its own slot so it never
 * touches another thread's data.
 */
static char* next_cmd_slot(void)
{
    char* slot = cmd_slots[cmd_slot_index % CMD_SLOT_COUNT];
    cmd_slot_index++;
    return slot;
}

/* Pointer set just before creating a command thread, read only by that thread */
static char* current_cmd_slot = 0;

/*
 * Simple string helpers (avoid pulling in libc)
 */
static void kstrcpy(char* dest, const char* src)
{
    while (*src) *dest++ = *src++;
    *dest = '\0';
}

/*
 * terminal_prompt - Show the shell prompt
 */
static void terminal_prompt(void)
{
    tty_write("ASX> ");
}

/*
 * command_thread_wrapper - Runs in its own thread.
 *
 * Reads from its private cmd slot (set before this thread was created),
 * executes the command, clears the executing flag, then exits cleanly
 * via thread_exit() so the scheduler can reclaim the stack and thread struct.
 */
void command_thread_wrapper(void)
{
    /* Take a local copy of the slot pointer - it belongs to us alone */
    char* my_cmd = current_cmd_slot;

    /* Execute the command */
    commands_execute(my_cmd);

    /* Signal terminal_thread that we are done */
    command_executing = false;

    /* Mark this thread as a zombie so the scheduler frees its resources.
     * thread_exit() sets state = THREAD_ZOMBIE then loops calling
     * thread_yield(). The scheduler must free zombie threads on switch. */
    thread_exit();
}

/*
 * keyboard_input_thread - Collects keystrokes and fills command_buffer.
 */
void keyboard_input_thread(void)
{
    while (1) {
        char c = keyboard_getchar();

        if (c != 0) {
            if (c == '\n') {
                tty_write("\n");
                command_buffer[command_pos] = '\0';
                command_ready = true;
                command_pos   = 0;
            }
            else if (c == '\b') {
                if (command_pos > 0) {
                    command_pos--;
                    tty_write("\b \b");
                }
            }
            else if (c == '\t') {
                /* autocomplete placeholder */
            }
            else if (c >= 32 && c <= 126) {
                if (command_pos < MAX_COMMAND_LENGTH - 1) {
                    command_buffer[command_pos++] = c;
                    char str[2] = {c, '\0'};
                    tty_write(str);
                }
            }
        }

        thread_yield();
        for (volatile int i = 0; i < 100000; i++);
    }
}

/*
 * terminal_thread - Main shell loop.
 *
 * Waits for command_ready, spawns a command thread, then waits for it to
 * finish before printing the next prompt. This prevents interleaved output
 * and ensures pending_command is never overwritten while in use.
 */
void terminal_thread(void)
{
    /* Wait for system to stabilize */
    for (volatile int i = 0; i < 500000000; i++);

    commands_init();

    tty_clear();
    tty_write("========================================\n");
    tty_write("  ASX OS Terminal v0.1\n");
    tty_write("========================================\n\n");
    tty_write("Welcome to ASX OS!\n");
    tty_write("Type 'help' for available commands.\n");
    tty_write("Each command runs in its own thread.\n\n");

    terminal_prompt();

    while (1) {
        if (command_ready && !command_executing) {
            command_ready     = false;
            command_executing = true;

            /* Give the new thread its own private copy of the command */
            char* slot = next_cmd_slot();
            kstrcpy(slot, (const char*)command_buffer);
            current_cmd_slot = slot;  /* command thread reads this once */

            struct thread* cmd_thread = thread_create(command_thread_wrapper);
            if (cmd_thread) {
                scheduler_add(cmd_thread);
            } else {
                tty_write("ERROR: Failed to create command thread!\n");
                command_executing = false;
            }

            /*
             * Wait for the command to finish before showing the prompt.
             * This prevents the prompt from appearing in the middle of
             * command output and stops the user from queuing another
             * command while one is running.
             */
            while (command_executing) {
                thread_yield();
            }

            terminal_prompt();
        }

        thread_yield();
        for (volatile int i = 0; i < 100000; i++);
    }
}

/*
 * kernel_entry - Main kernel entry point
 */
void kernel_entry(void)
{
    tty_initialize();
    tty_clear();
    tty_write("========================================\n");
    tty_write("  ASX OS - BOOTING\n");
    tty_write("========================================\n\n");

    tty_write("[1/11] IDT...");
    idt_init();
    tty_write("OK\n");

    tty_write("[2/11] LAPIC...");
    lapic_init();
    tty_write("OK\n");

    tty_write("[3/11] Disabling legacy PIC...");
    outb(0xA1, 0xFF);
    outb(0x21, 0xFF);
    tty_write("OK\n");

    tty_write("[4/11] IOAPIC...");
    ioapic_init();
    tty_write("OK\n");

    tty_write("[5/11] Keyboard...");
    keyboard_init();
    tty_write("OK\n");

    tty_write("[6/11] Stack allocator...");
    stack_init();
    tty_write("OK\n");

    tty_write("[7/11] Scheduler...");
    scheduler_init();
    tty_write("OK\n");

    tty_write("[8/11] Creating keyboard thread...");
    struct thread* t_keyboard = thread_create(keyboard_input_thread);
    if (!t_keyboard) {
        tty_write("FAILED!\n");
        for(;;) __asm__ volatile("hlt");
    }
    tty_write("OK\n");

    tty_write("[9/11] Creating terminal thread...");
    struct thread* t_terminal = thread_create(terminal_thread);
    if (!t_terminal) {
        tty_write("FAILED!\n");
        for(;;) __asm__ volatile("hlt");
    }
    tty_write("OK\n");

    tty_write("[10/11] Adding threads to scheduler...");
    scheduler_add(t_keyboard);
    scheduler_add(t_terminal);
    tty_write("OK\n");

    tty_write("[11/11] Enabling scheduling...");
    enable_scheduling();
    tty_write("OK\n");

    tty_write("[12/11] Starting timer...");
    lapic_timer_init(32, 100);  /* 100 Hz */
    __asm__ volatile("sti");
    tty_write("OK\n\n");

    tty_write("========================================\n");
    tty_write("  SYSTEM READY\n");
    tty_write("========================================\n\n");
    tty_write("Starting terminal...\n\n");

    for(;;) {
        __asm__ volatile("hlt");
    }
}