/* kernel/core/commands.c - DIAGNOSTIC VERSION */
#include "commands.h"
#include <kernel/tty.h>
#include "../arch/x86_64/cpu_info.h"

/* Uptime counter - incremented by timer interrupt */
static volatile uint32_t uptime_seconds = 0;
static volatile uint32_t uptime_ticks = 0;
static volatile uint32_t uptime_tick_calls = 0;  /* Total number of times uptime_tick was called */

/* Forward declarations */
static void uint32_to_str(uint32_t num, char* str);

/* String utility functions */
static int strcmp(const char* s1, const char* s2)
{
    while (*s1 && (*s1 == *s2)) {
        s1++;
        s2++;
    }
    return *(unsigned char*)s1 - *(unsigned char*)s2;
}

static int strlen(const char* s)
{
    int len = 0;
    while (*s++) len++;
    return len;
}

static bool starts_with(const char* str, const char* prefix)
{
    while (*prefix) {
        if (*str != *prefix) return false;
        str++;
        prefix++;
    }
    return true;
}

static const char* skip_whitespace(const char* str)
{
    while (*str == ' ' || *str == '\t') {
        str++;
    }
    return str;
}

static void uint32_to_str(uint32_t num, char* str)
{
    if (num == 0) {
        str[0] = '0';
        str[1] = '\0';
        return;
    }
    
    char temp[12];
    int i = 0;
    
    while (num > 0) {
        temp[i++] = '0' + (num % 10);
        num /= 10;
    }
    
    int j = 0;
    while (i > 0) {
        str[j++] = temp[--i];
    }
    str[j] = '\0';
}

/* ========================================
 * UPTIME SYSTEM
 * ======================================== */

void uptime_tick(void)
{
    uptime_tick_calls++;  /* Count total calls */
    uptime_ticks++;
    if (uptime_ticks >= 100) {
        uptime_seconds++;
        uptime_ticks = 0;
    }
    
    /* Debug: Print a dot every 10 ticks to verify timer is working */
    /* Remove this after confirming timer works */
    if (uptime_tick_calls % 10 == 0) {
        /* Just a simple marker - you can remove this later */
    }
}

/* ========================================
 * COMMAND HANDLERS
 * ======================================== */

static void cmd_help(const char* args)
{
    tty_write("\nASX OS Terminal Commands:\n");
    tty_write("================================\n");
    tty_write("  helpme             - Show this help message\n");
    tty_write("  clean           - Clean the screen\n");
    tty_write("  cpuinfo          - Display CPU information\n");
    tty_write("  about            - About ASX OS\n");
    tty_write("  write <text>      - Write text back\n");
    tty_write("  uptime           - Show system uptime\n");
    tty_write("  version          - Show OS version\n");
    tty_write("  debug            - Show debug info\n");
    tty_write("settings           - Show settings\n");
    tty_write("\n");
}

static void cmd_clear(const char* args)
{
    tty_clear();
    tty_write("ASX OS Terminal v0.1\n");
    tty_write("Type 'helpme' for available commands.\n\n");
}

static void cmd_cpuinfo(const char* args)
{
    tty_write("\n");
    cpu_info_print();
    tty_write("\n");
}

static void cmd_about(const char* args)
{
    tty_write("\n");
    tty_write("╔════════════════════════════════════════╗\n");
    tty_write("║          ASX OS v0.1                   ║\n");
    tty_write("╠════════════════════════════════════════╣\n");
    tty_write("║  A simple operating system             ║\n");
    tty_write("║                                        ║\n");
    tty_write("║  Features:                             ║\n");
    tty_write("║    • Multithreading                    ║\n");
    tty_write("║    • Keyboard input                    ║\n");
    tty_write("║    • Terminal interface                ║\n");
    tty_write("║    • APIC support                      ║\n");
    tty_write("║    • Command system                    ║\n");
    tty_write("║                                        ║\n");
    tty_write("║  Architecture: x86 (32-bit)            ║\n");
    tty_write("╚════════════════════════════════════════╝\n");
    tty_write("\n");
}

static void cmd_echo(const char* args)
{
    args = skip_whitespace(args);
    
    if (*args == '\0') {
        tty_write("\n");
    } else {
        tty_write("\n");
        tty_write(args);
        tty_write("\n\n");
    }
}

static void cmd_version(const char* args)
{
    tty_write("\nASX OS Version 0.1.0\n");
    tty_write("Build: Terminal Edition (Diagnostic)\n\n");
}

static void cmd_debug(const char* args)
{
    tty_write("\n=================================\n");
    tty_write("       UPTIME DEBUG INFO\n");
    tty_write("=================================\n");
    
    tty_write("Total uptime_tick() calls: ");
    char calls_str[12];
    uint32_to_str(uptime_tick_calls, calls_str);
    tty_write(calls_str);
    tty_write("\n");
    
    tty_write("Current uptime_ticks: ");
    char ticks_str[12];
    uint32_to_str(uptime_ticks, ticks_str);
    tty_write(ticks_str);
    tty_write("\n");
    
    tty_write("Current uptime_seconds: ");
    char sec_str[12];
    uint32_to_str(uptime_seconds, sec_str);
    tty_write(sec_str);
    tty_write("\n");
    
    tty_write("\nExpected behavior:\n");
    tty_write("- uptime_tick() called 100x per second\n");
    tty_write("- uptime_ticks should be 0-99\n");
    tty_write("- uptime_seconds increments every 100 ticks\n");
    
    tty_write("\nCalculated frequency:\n");
    if (uptime_seconds > 0) {
        uint32_t hz = uptime_tick_calls / uptime_seconds;
        tty_write("Timer frequency: ~");
        char hz_str[12];
        uint32_to_str(hz, hz_str);
        tty_write(hz_str);
        tty_write(" Hz\n");
    } else {
        tty_write("(Wait a few seconds for calculation)\n");
    }
    
    tty_write("=================================\n\n");
}

static void cmd_settings(const char* args)
{
    tty_write("\n");
    tty_write("Settings:\n");
    tty_write("================================\n");
    tty_write("  - Terminal color: blue\n");
    tty_write("  - Terminal font: 12px\n");
    tty_write("  - Terminal background: black\n");
}

static void cmd_uptime(const char* args)
{
    uint32_t seconds = uptime_seconds;
    uint32_t ticks = uptime_ticks;
    
    tty_write("\n=== UPTIME DEBUG ===\n");
    tty_write("Raw seconds: ");
    char debug_sec[12];
    uint32_to_str(seconds, debug_sec);
    tty_write(debug_sec);
    tty_write("\nRaw ticks: ");
    char debug_tick[12];
    uint32_to_str(ticks, debug_tick);
    tty_write(debug_tick);
    tty_write("\n====================\n");
    
    uint32_t display_seconds = seconds;
    uint32_t minutes = display_seconds / 60;
    uint32_t hours = minutes / 60;
    uint32_t days = hours / 24;
    
    display_seconds = display_seconds % 60;
    minutes = minutes % 60;
    hours = hours % 24;
    
    tty_write("System Uptime: ");
    
    if (days > 0) {
        char day_str[12];
        uint32_to_str(days, day_str);
        tty_write(day_str);
        tty_write(days == 1 ? " day, " : " days, ");
    }
    
    char hour_str[12];
    uint32_to_str(hours, hour_str);
    tty_write(hour_str);
    tty_write(":");
    
    if (minutes < 10) tty_write("0");
    char min_str[12];
    uint32_to_str(minutes, min_str);
    tty_write(min_str);
    tty_write(":");
    
    if (display_seconds < 10) tty_write("0");
    char sec_str[12];
    uint32_to_str(display_seconds, sec_str);
    tty_write(sec_str);
    
    tty_write("\n\n");
}

/* ========================================
 * COMMAND REGISTRY
 * ======================================== */

static struct command commands[] = {
    {"helpme",     "Show available commands",           cmd_help},
    {"clean",    "Clear the screen",                  cmd_clear},
    {"cpuinfo",  "Display CPU information",           cmd_cpuinfo},
    {"about",    "About ASX OS",                      cmd_about},
    {"write",     "Echo text back",                    cmd_echo},
    {"version",  "Show OS version",                   cmd_version},
    {"uptime",   "Show system uptime",                cmd_uptime},
    {"debug",    "Show uptime debug info",            cmd_debug},
    {"settings",     "Show settings",                  cmd_settings},
    {NULL, NULL, NULL}
};

/* ========================================
 * COMMAND SYSTEM API
 * ======================================== */

void commands_init(void)
{
    /* Nothing to initialize yet */
}

bool commands_execute(const char* input)
{
    input = skip_whitespace(input);
    
    if (*input == '\0') {
        return true;
    }
    
    int cmd_len = 0;
    const char* p = input;
    while (*p && *p != ' ' && *p != '\t') {
        cmd_len++;
        p++;
    }
    
    for (int i = 0; commands[i].name != NULL; i++) {
        int name_len = strlen(commands[i].name);
        
        if (cmd_len == name_len && starts_with(input, commands[i].name)) {
            const char* args = input + cmd_len;
            commands[i].handler(args);
            return true;
        }
    }
    
    tty_write("\nUnknown command: '");
    
    for (int i = 0; i < cmd_len && i < 50; i++) {
        char c[2] = {input[i], '\0'};
        tty_write(c);
    }
    
    tty_write("'\n");
    tty_write("Type 'help' for available commands.\n\n");
    return false;
}

void commands_list_all(void)
{
    tty_write("\nAvailable commands:\n");
    for (int i = 0; commands[i].name != NULL; i++) {
        tty_write("  ");
        tty_write(commands[i].name);
        
        int len = strlen(commands[i].name);
        for (int j = len; j < 15; j++) {
            tty_write(" ");
        }
        
        tty_write("- ");
        tty_write(commands[i].description);
        tty_write("\n");
    }
    tty_write("\n");
}