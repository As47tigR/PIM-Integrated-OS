/* kernel/core/commands.h - Terminal Command System */
#ifndef COMMANDS_H
#define COMMANDS_H

#include <stdbool.h>

/* Command handler function type */
typedef void (*command_handler_t)(const char* args);

/* Command structure */
struct command {
    const char* name;
    const char* description;
    command_handler_t handler;
};

/* Command system API */
void commands_init(void);
bool commands_execute(const char* input);
void commands_list_all(void);

/* Uptime API - called by timer interrupt */
void uptime_tick(void);

#endif /* COMMANDS_H */