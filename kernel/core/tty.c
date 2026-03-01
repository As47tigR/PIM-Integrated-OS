/* kernel/core/tty.c - UPDATED WITH CLEAR AND BACKSPACE */
#include <kernel/tty.h>
#include <stdint.h>
#include <stddef.h>

#define V_WIDTH  80
#define V_HEIGHT 25

static volatile uint16_t* const vga_buffer =
(volatile uint16_t*) 0xB8000;

static size_t t_row;
static size_t t_column;
static uint8_t t_color;

static inline uint16_t vga_entry(char ch, uint8_t color)
{
    return (uint16_t) ch | ((uint16_t) color << 8);
}

static void tty_scroll(void)
{
    for (size_t y = 1; y < V_HEIGHT; y++) {
        for (size_t x = 0; x < V_WIDTH; x++) {
            vga_buffer[(y - 1) * V_WIDTH + x] =
            vga_buffer[y * V_WIDTH + x];
        }
    }

    /* Clear last line */
    for (size_t x = 0; x < V_WIDTH; x++) {
        vga_buffer[(V_HEIGHT - 1) * V_WIDTH + x] =
        vga_entry(' ', t_color);
    }

    t_row = V_HEIGHT - 1;
}

void tty_initialize(void)
{
    t_row = 0;
    t_column = 0;
    t_color = 0x0F;

    for (size_t y = 0; y < V_HEIGHT; y++) {
        for (size_t x = 0; x < V_WIDTH; x++) {
            vga_buffer[y * V_WIDTH + x] =
            vga_entry(' ', t_color);
        }
    }
}

/*
 * tty_clear - Clear screen and reset cursor
 * NEW FUNCTION
 */
void tty_clear(void)
{
    t_row = 0;
    t_column = 0;

    for (size_t y = 0; y < V_HEIGHT; y++) {
        for (size_t x = 0; x < V_WIDTH; x++) {
            vga_buffer[y * V_WIDTH + x] =
            vga_entry(' ', t_color);
        }
    }
}

/*
 * tty_set_color - Set text color
 * NEW FUNCTION
 */
void tty_set_color(uint8_t color)
{
    t_color = color;
}

static void tty_putc(char c)
{
    /* Handle newline */
    if (c == '\n') {
        t_column = 0;
        t_row++;
        if (t_row >= V_HEIGHT)
            tty_scroll();
        return;
    }

    /* Handle backspace - NEW */
    if (c == '\b') {
        if (t_column > 0) {
            t_column--;
            vga_buffer[t_row * V_WIDTH + t_column] =
            vga_entry(' ', t_color);
        }
        return;
    }

    /* Regular character */
    vga_buffer[t_row * V_WIDTH + t_column] =
    vga_entry(c, t_color);

    t_column++;
    if (t_column >= V_WIDTH) {
        t_column = 0;
        t_row++;
        if (t_row >= V_HEIGHT)
            tty_scroll();
    }
}

void tty_write(const char* str)
{
    for (size_t i = 0; str[i]; i++)
        tty_putc(str[i]);
}

void tty_write_hex(uint32_t value)
{
    static const char hex[] = "0123456789ABCDEF";
    char buf[11];

    buf[0] = '0';
    buf[1] = 'x';

    for (int i = 0; i < 8; i++) {
        buf[9 - i] = hex[value & 0xF];
        value >>= 4;
    }

    buf[10] = '\0';
    tty_write(buf);
}
