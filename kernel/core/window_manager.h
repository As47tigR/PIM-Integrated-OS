/* kernel/core/window_manager.h - Window/Tab Management System */
#ifndef WINDOW_MANAGER_H
#define WINDOW_MANAGER_H

#include <stdint.h>
#include <stdbool.h>
#include "thread.h"

#define MAX_WINDOWS 10

/* Window types */
typedef enum {
    WINDOW_MENU,
    WINDOW_DEBUG,
    WINDOW_HELLO_WORLD,
    WINDOW_CPU_INFO,
    WINDOW_TERMINAL
} window_type_t;

/* Window state */
typedef enum {
    WINDOW_STATE_ACTIVE,
    WINDOW_STATE_BACKGROUND,
    WINDOW_STATE_CLOSED
} window_state_t;

/* Window structure */
typedef struct window {
    uint32_t id;
    window_type_t type;
    window_state_t state;
    char title[32];
    struct thread* thread;
    void (*render_func)(void);
    void (*input_handler)(char c);
    void (*cleanup_func)(void);
    struct window* next;
} window_t;

/* Window manager API */
void wm_init(void);
window_t* wm_create_window(window_type_t type, const char* title, void (*thread_func)(void));
void wm_switch_to_window(uint32_t window_id);
void wm_switch_next_window(void);
void wm_close_active_window(void);
void wm_show_window_switcher(void);
void wm_hide_window_switcher(void);
window_t* wm_get_active_window(void);
void wm_render_active_window(void);
bool wm_handle_input(char c);
void wm_set_input_handler(window_t* win, void (*handler)(char c));
void wm_set_cleanup_handler(window_t* win, void (*cleanup)(void));

#endif /* WINDOW_MANAGER_H */
