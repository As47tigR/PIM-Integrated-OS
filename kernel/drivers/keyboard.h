/* kernel/drivers/keyboard.h */
#ifndef DRIVERS_KEYBOARD_H
#define DRIVERS_KEYBOARD_H

#include <stdint.h>
#include <stdbool.h>

/*
 * PS/2 Keyboard Driver
 *
 * The keyboard communicates via I/O ports 0x60 (data) and 0x64 (command/status)
 * When a key is pressed/released, it sends a scancode via IRQ1
 */

/* Keyboard I/O ports */
#define KEYBOARD_DATA_PORT    0x60  /* Read: scancode, Write: command data */
#define KEYBOARD_STATUS_PORT  0x64  /* Read: status, Write: command */

/* Status register bits */
#define KEYBOARD_STATUS_OUTPUT_FULL  0x01  /* Output buffer full (data available) */
#define KEYBOARD_STATUS_INPUT_FULL   0x02  /* Input buffer full (don't write yet) */

/* Special keys */
#define KEY_ESCAPE      0x01
#define KEY_BACKSPACE   0x0E
#define KEY_TAB         0x0F
#define KEY_ENTER       0x1C
#define KEY_LCTRL       0x1D
#define KEY_LSHIFT      0x2A
#define KEY_RSHIFT      0x36
#define KEY_LALT        0x38
#define KEY_CAPSLOCK    0x3A
#define KEY_F1          0x3B
#define KEY_F2          0x3C
#define KEY_F3          0x3D
#define KEY_F4          0x3E
#define KEY_F5          0x3F
#define KEY_F6          0x40
#define KEY_F7          0x41
#define KEY_F8          0x42
#define KEY_F9          0x43
#define KEY_F10         0x44
#define KEY_NUMLOCK     0x45
#define KEY_SCROLLLOCK  0x46
#define KEY_HOME        0x47
#define KEY_UP          0x48
#define KEY_PAGEUP      0x49
#define KEY_LEFT        0x4B
#define KEY_RIGHT       0x4D
#define KEY_END         0x4F
#define KEY_DOWN        0x50
#define KEY_PAGEDOWN    0x51
#define KEY_INSERT      0x52
#define KEY_DELETE      0x53
/* Add to kernel/drivers/keyboard.h */

#define KEY_UP          0x48
#define KEY_DOWN        0x50
#define KEY_LEFT        0x4B
#define KEY_RIGHT       0x4D
/* Circular buffer for keyboard input */
#define KEYBOARD_BUFFER_SIZE 256

/**
 * keyboard_init - Initialize the keyboard driver
 *
 * Sets up the keyboard interrupt handler (IRQ1)
 * and enables keyboard interrupts in the PIC
 */
void keyboard_init(void);

/**
 * keyboard_getchar - Get next character from keyboard buffer
 *
 * @return: ASCII character if available, 0 if buffer empty
 *
 * Non-blocking: returns immediately even if no key pressed
 */
char keyboard_getchar(void);

/**
 * keyboard_getchar_blocking - Wait for and return next character
 *
 * @return: ASCII character
 *
 * Blocking: waits until a key is pressed
 */
char keyboard_getchar_blocking(void);

/**
 * keyboard_has_input - Check if keyboard buffer has data
 *
 * @return: true if buffer has characters, false otherwise
 */
bool keyboard_has_input(void);

/**
 * keyboard_clear_buffer - Clear the keyboard input buffer
 *
 * Useful for discarding pending input
 */
void keyboard_clear_buffer(void);

#endif /* DRIVERS_KEYBOARD_H */
