/* kernel/core/window_manager.c - Window/Tab Management Implementation */
#include "window_manager.h"
#include "thread.h"
#include "scheduler.h"
#include <kernel/tty.h>

/* Window list */
static window_t windows[MAX_WINDOWS];
static uint32_t window_count = 0;
static window_t* active_window = NULL;
static bool switcher_visible = false;
static uint32_t next_window_id = 1;

/* Forward declarations */
static void render_menu_window(void);
static void render_debug_window(void);

/*
 * wm_init - Initialize window manager
 */
void wm_init(void)
{
    window_count = 0;
    active_window = NULL;
    switcher_visible = false;
    next_window_id = 1;

    /* Initialize all windows as closed */
    for (int i = 0; i < MAX_WINDOWS; i++) {
        windows[i].state = WINDOW_STATE_CLOSED;
        windows[i].thread = NULL;
        windows[i].next = NULL;
    }

    /* Create the main menu window (ID 0, always exists) */
    windows[0].id = 0;
    windows[0].type = WINDOW_MENU;
    windows[0].state = WINDOW_STATE_ACTIVE;
    windows[0].thread = NULL;  /* Menu runs in main thread */
    windows[0].render_func = render_menu_window;
    windows[0].input_handler = NULL;
    windows[0].cleanup_func = NULL;

    /* Copy title */
    const char* title = "Main Menu";
    int i;
    for (i = 0; i < 31 && title[i] != '\0'; i++) {
        windows[0].title[i] = title[i];
    }
    windows[0].title[i] = '\0';

    window_count = 1;
    active_window = &windows[0];
}

/*
 * wm_create_window - Create a new window and its thread
 */
window_t* wm_create_window(window_type_t type, const char* title, void (*thread_func)(void))
{
    if (window_count >= MAX_WINDOWS) {
        return NULL;
    }

    /* Find free slot */
    int slot = -1;
    for (int i = 1; i < MAX_WINDOWS; i++) {  /* Start at 1, slot 0 is menu */
        if (windows[i].state == WINDOW_STATE_CLOSED) {
            slot = i;
            break;
        }
    }

    if (slot == -1) {
        return NULL;
    }

    window_t* win = &windows[slot];
    win->id = next_window_id++;
    win->type = type;
    win->state = WINDOW_STATE_BACKGROUND;
    win->input_handler = NULL;
    win->cleanup_func = NULL;

    /* Copy title */
    int i;
    for (i = 0; i < 31 && title[i] != '\0'; i++) {
        win->title[i] = title[i];
    }
    win->title[i] = '\0';

    /* Create thread if thread function provided */
    if (thread_func) {
        win->thread = thread_create(thread_func);
        if (!win->thread) {
            win->state = WINDOW_STATE_CLOSED;
            return NULL;
        }
        scheduler_add(win->thread);
    } else {
        win->thread = NULL;
    }

    window_count++;
    return win;
}

/*
 * wm_switch_to_window - Switch to a specific window by ID
 */
void wm_switch_to_window(uint32_t window_id)
{
    window_t* target = NULL;

    /* Find window by ID */
    for (int i = 0; i < MAX_WINDOWS; i++) {
        if (windows[i].state != WINDOW_STATE_CLOSED && windows[i].id == window_id) {
            target = &windows[i];
            break;
        }
    }

    if (!target) {
        return;
    }

    /* Deactivate current window */
    if (active_window) {
        active_window->state = WINDOW_STATE_BACKGROUND;
    }

    /* Activate new window */
    active_window = target;
    active_window->state = WINDOW_STATE_ACTIVE;

    /* Render the new window */
    wm_render_active_window();
}

/*
 * wm_switch_next_window - Cycle to next open window
 */
void wm_switch_next_window(void)
{
    if (window_count <= 1) {
        return;  /* Only menu exists */
    }

    /* Find current window index */
    int current_idx = -1;
    for (int i = 0; i < MAX_WINDOWS; i++) {
        if (&windows[i] == active_window) {
            current_idx = i;
            break;
        }
    }

    if (current_idx == -1) {
        return;
    }

    /* Find next active window */
    int next_idx = (current_idx + 1) % MAX_WINDOWS;
    while (next_idx != current_idx) {
        if (windows[next_idx].state != WINDOW_STATE_CLOSED) {
            wm_switch_to_window(windows[next_idx].id);
            return;
        }
        next_idx = (next_idx + 1) % MAX_WINDOWS;
    }
}

/*
 * wm_close_active_window - Close the currently active window
 */
void wm_close_active_window(void)
{
    if (!active_window || active_window->id == 0) {
        return;  /* Can't close main menu */
    }

    /* Call cleanup handler if exists */
    if (active_window->cleanup_func) {
        active_window->cleanup_func();
    }

    /* Mark thread for termination (scheduler will handle cleanup) */
    if (active_window->thread) {
        active_window->thread->state = THREAD_TERMINATED;
    }

    /* Close the window */
    active_window->state = WINDOW_STATE_CLOSED;
    active_window->thread = NULL;
    window_count--;

    /* Switch back to menu */
    wm_switch_to_window(0);
}

/*
 * wm_show_window_switcher - Display window switcher overlay
 */
void wm_show_window_switcher(void)
{
    if (switcher_visible) {
        return;
    }

    switcher_visible = true;

    /* Save current cursor position, then draw overlay */
    tty_write("\n\n");
    tty_write("========================================\n");
    tty_write("        WINDOW SWITCHER (TAB)\n");
    tty_write("========================================\n");

    /* List all open windows */
    for (int i = 0; i < MAX_WINDOWS; i++) {
        if (windows[i].state != WINDOW_STATE_CLOSED) {
            if (&windows[i] == active_window) {
                tty_write(" > [");
            } else {
                tty_write("   [");
            }

            /* Write window ID */
            char id_str[4];
            id_str[0] = '0' + (windows[i].id % 10);
            id_str[1] = '\0';
            tty_write(id_str);
            tty_write("] ");

            /* Write title */
            tty_write(windows[i].title);
            tty_write("\n");
        }
    }

    tty_write("========================================\n");
    tty_write("TAB: Next Window | ESC: Close | Release TAB: Select\n");
}

/*
 * wm_hide_window_switcher - Hide window switcher and restore view
 */
void wm_hide_window_switcher(void)
{
    if (!switcher_visible) {
        return;
    }

    switcher_visible = false;
    wm_render_active_window();
}

/*
 * wm_get_active_window - Get currently active window
 */
window_t* wm_get_active_window(void)
{
    return active_window;
}

/*
 * render_menu_window - Render the main menu
 */
static void render_menu_window(void)
{
    tty_clear();
    tty_write("ASX OS v0.1 - Program Menu\n");
    tty_write("==========================\n\n");
    tty_write("1 - Hello World Program\n");
    tty_write("2 - CPU CHECK DETAILS\n");
    tty_write("3 - ASX TERMINAL TSX\n\n");
    tty_write("Press TAB to switch windows\n");
    tty_write("Press ESC to close active window\n\n");
    tty_write("Press a number to select: ");
}

/*
 * render_debug_window - Render debug view
 */
static void render_debug_window(void)
{
    tty_clear();
    tty_write("========================================\n");
    tty_write("  ASX OS - DEBUG VIEW\n");
    tty_write("========================================\n\n");
    tty_write("System Status: RUNNING\n");
    tty_write("Active Windows: ");

    char count_str[4];
    count_str[0] = '0' + (window_count % 10);
    count_str[1] = '\0';
    tty_write(count_str);
    tty_write("\n\n");

    /* List windows */
    for (int i = 0; i < MAX_WINDOWS; i++) {
        if (windows[i].state != WINDOW_STATE_CLOSED) {
            tty_write("  - ");
            tty_write(windows[i].title);
            if (&windows[i] == active_window) {
                tty_write(" [ACTIVE]");
            }
            tty_write("\n");
        }
    }

    tty_write("\nPress TAB to switch windows\n");
}

/*
 * wm_render_active_window - Render the currently active window
 */
void wm_render_active_window(void)
{
    if (!active_window) {
        return;
    }

    if (active_window->render_func) {
        active_window->render_func();
    } else {
        /* Default render */
        tty_clear();
        tty_write(active_window->title);
        tty_write("\n\nNo render function set.\n");
    }
}

/*
 * wm_handle_input - Handle input for window manager (returns true if consumed)
 */
bool wm_handle_input(char c)
{
    /* TAB key - show switcher or cycle */
    if (c == '\t') {
        if (switcher_visible) {
            wm_switch_next_window();
        } else {
            wm_show_window_switcher();
        }
        return true;
    }

    /* ESC key - close window or hide switcher */
    if (c == '\x1B') {  /* ESC */
        if (switcher_visible) {
            wm_hide_window_switcher();
        } else {
            wm_close_active_window();
        }
        return true;
    }

    /* If switcher is visible, consume all other input */
    if (switcher_visible) {
        return true;
    }

    /* Pass input to active window's handler */
    if (active_window && active_window->input_handler) {
        active_window->input_handler(c);
        return true;
    }

    return false;
}

/*
 * wm_set_input_handler - Set input handler for a window
 */
void wm_set_input_handler(window_t* win, void (*handler)(char c))
{
    if (win) {
        win->input_handler = handler;
    }
}

/*
 * wm_set_cleanup_handler - Set cleanup handler for a window
 */
void wm_set_cleanup_handler(window_t* win, void (*cleanup)(void))
{
    if (win) {
        win->cleanup_func = cleanup;
    }
}
