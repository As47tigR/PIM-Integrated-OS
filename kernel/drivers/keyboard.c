/* kernel/drivers/keyboard.c - DIAGNOSTIC VERSION */
#include "keyboard.h"
#include "../arch/x86_64/lapic.h"
#include <kernel/tty.h>

static inline uint8_t inb(uint16_t port)
{
    uint8_t ret;
    __asm__ volatile("inb %1, %0" : "=a"(ret) : "Nd"(port));
    return ret;
}

static inline void outb(uint16_t port, uint8_t val)
{
    __asm__ volatile("outb %0, %1" : : "a"(val), "Nd"(port));
}

static const char scancode_to_ascii[] = {
    0,'\x1B','1','2','3','4','5','6','7','8','9','0','-','=','\b','\t',
    'q','w','e','r','t','y','u','i','o','p','[',']','\n',0,'a','s',
    'd','f','g','h','j','k','l',';','\'','`',0,'\\','z','x','c','v',
    'b','n','m',',','.','/',0,'*',0,' ',0,0,0,0,0,0,
    0,0,0,0,0,0,0,'7','8','9','-','4','5','6','+','1',
    '2','3','0','.',0,0,0,0,0,0
};

static const char scancode_to_ascii_shift[] = {
    0,'\x1B','!','@','#','$','%','^','&','*','(',')','_','+','\b','\t',
    'Q','W','E','R','T','Y','U','I','O','P','{','}','\n',0,'A','S',
    'D','F','G','H','J','K','L',':','"','~',0,'|','Z','X','C','V',
    'B','N','M','<','>','?',0,'*',0,' ',0,0,0,0,0,0,
    0,0,0,0,0,0,0,'7','8','9','-','4','5','6','+','1',
    '2','3','0','.',0,0,0,0,0,0
};

static bool shift_pressed = false;
static bool ctrl_pressed = false;
static bool alt_pressed = false;
static bool capslock_on = false;

static char keyboard_buffer[KEYBOARD_BUFFER_SIZE];
static volatile uint32_t buffer_read_pos = 0;
static volatile uint32_t buffer_write_pos = 0;

static void buffer_put(char c)
{
    uint32_t next_pos = (buffer_write_pos + 1) % KEYBOARD_BUFFER_SIZE;
    if (next_pos != buffer_read_pos) {
        keyboard_buffer[buffer_write_pos] = c;
        buffer_write_pos = next_pos;
    }
}

static char buffer_get(void)
{
    if (buffer_read_pos == buffer_write_pos) {
        return 0;
    }
    char c = keyboard_buffer[buffer_read_pos];
    buffer_read_pos = (buffer_read_pos + 1) % KEYBOARD_BUFFER_SIZE;
    return c;
}

void keyboard_handler(void)
{
    tty_write("K");  // Debug: handler called

    uint8_t scancode = inb(KEYBOARD_DATA_PORT);

    bool key_released = (scancode & 0x80) != 0;
    scancode &= 0x7F;

    if (scancode == 0x2A || scancode == 0x36) {
        shift_pressed = !key_released;
        goto done;
    }
    if (scancode == 0x1D) {
        ctrl_pressed = !key_released;
        goto done;
    }
    if (scancode == 0x38) {
        alt_pressed = !key_released;
        goto done;
    }
    if (scancode == 0x3A && !key_released) {
        capslock_on = !capslock_on;
        goto done;
    }

    if (key_released) goto done;

    char ascii = 0;
    if (scancode < sizeof(scancode_to_ascii)) {
        ascii = shift_pressed ? scancode_to_ascii_shift[scancode] : scancode_to_ascii[scancode];
        if (capslock_on && ascii >= 'a' && ascii <= 'z') {
            ascii = ascii - 'a' + 'A';
        } else if (capslock_on && shift_pressed && ascii >= 'A' && ascii <= 'Z') {
            ascii = ascii - 'A' + 'a';
        }
    }

    if (ascii != 0) {
        buffer_put(ascii);
    }

    done:
    lapic_send_eoi();
}

void keyboard_init(void)
{
    buffer_read_pos = 0;
    buffer_write_pos = 0;
    shift_pressed = false;
    ctrl_pressed = false;
    alt_pressed = false;
    capslock_on = false;

    /* Wait for keyboard controller to be ready */
    while (inb(0x64) & 0x02);

    /* Enable keyboard scanning */
    outb(0x64, 0xAE);  /* Enable first PS/2 port */

    /* Wait for controller */
    while (inb(0x64) & 0x02);

    /* Get current command byte */
    outb(0x64, 0x20);
    while (!(inb(0x64) & 0x01));
    uint8_t status = inb(0x60);

    /* Enable keyboard interrupt (bit 0) and translation (bit 6) */
    status |= 0x01;  /* Enable IRQ1 */
    status |= 0x40;  /* Enable translation */

    /* Write command byte back */
    while (inb(0x64) & 0x02);
    outb(0x64, 0x60);
    while (inb(0x64) & 0x02);
    outb(0x60, status);

    /* Enable keyboard scanning */
    while (inb(0x64) & 0x02);
    outb(0x60, 0xF4);
}

/* NEW: Polling version for debugging */
char keyboard_getchar_poll(void)
{
    /* Check if data is available */
    uint8_t status = inb(0x64);

    if (status & 0x01) {  /* Output buffer full */
        uint8_t scancode = inb(KEYBOARD_DATA_PORT);

        bool key_released = (scancode & 0x80) != 0;
        scancode &= 0x7F;

        if (scancode == 0x2A || scancode == 0x36) {
            shift_pressed = !key_released;
            return 0;
        }
        if (scancode == 0x1D) {
            ctrl_pressed = !key_released;
            return 0;
        }
        if (scancode == 0x38) {
            alt_pressed = !key_released;
            return 0;
        }
        if (scancode == 0x3A && !key_released) {
            capslock_on = !capslock_on;
            return 0;
        }

        if (key_released) return 0;

        char ascii = 0;
        if (scancode < sizeof(scancode_to_ascii)) {
            ascii = shift_pressed ? scancode_to_ascii_shift[scancode] : scancode_to_ascii[scancode];
            if (capslock_on && ascii >= 'a' && ascii <= 'z') {
                ascii = ascii - 'a' + 'A';
            } else if (capslock_on && shift_pressed && ascii >= 'A' && ascii <= 'Z') {
                ascii = ascii - 'A' + 'a';
            }
        }

        return ascii;
    }

    return 0;
}

char keyboard_getchar(void)
{
    /* Try buffer first (interrupt-driven) */
    char c = buffer_get();
    if (c != 0) {
        return c;
    }

    /* Fallback to polling if interrupts aren't working */
    return keyboard_getchar_poll();
}

char keyboard_getchar_blocking(void)
{
    char c;
    while ((c = keyboard_getchar()) == 0) {
        __asm__ volatile("hlt");
    }
    return c;
}

bool keyboard_has_input(void)
{
    return buffer_read_pos != buffer_write_pos;
}

void keyboard_clear_buffer(void)
{
    buffer_read_pos = buffer_write_pos;
}
