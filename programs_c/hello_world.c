/* programs_c/hello_world.c */
#include <kernel/tty.h>
#include "../drivers/keyboard.h"

/*
 * hello_world_entry - Hello World program
 *
 * Simple program that displays a message and waits for Enter to exit
 */
void hello_world_entry(void)
{
    /* Clear screen and display program header */
    tty_clear();
    tty_write("================================\n");
    tty_write("    HELLO WORLD PROGRAM\n");
    tty_write("================================\n\n");

    tty_write("You can type here:\n");
    tty_write("> ");

    /* Input loop - echo characters until Enter is pressed */
    while (1) {
        char c = keyboard_getchar();

        if (c != 0) {
            /* Check if Enter was pressed */
            if (c == '\x1B') {
                tty_write("\n\n");
                tty_write("Exiting Hello World program...\n");

                /* Small delay so user can see the message */
                for (volatile int i = 0; i < 100000000; i++);
                return;  /* Return to kernel_entry */
            }

            /* Check if backspace was pressed */
            if (c == '\b') {
                tty_write("\b");  /* Let TTY handle backspace */
            } else {
                /* Echo the character */
                char str[2] = {c, '\0'};
                tty_write(str);
            }
        }

        /* Halt until next interrupt to save CPU */
        __asm__ volatile("hlt");
    }
}
