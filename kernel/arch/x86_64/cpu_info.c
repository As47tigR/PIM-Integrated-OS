#include "cpu_info.h"
#include <kernel/tty.h>

/* Cached CPU info (read-only after init) */
static char cpu_vendor[13];
static uint32_t cpu_family;
static uint32_t cpu_model;
static bool has_apic;
static bool has_x2apic;

static inline void cpuid(uint32_t leaf,
                         uint32_t* eax,
                         uint32_t* ebx,
                         uint32_t* ecx,
                         uint32_t* edx)
{
    __asm__ volatile("cpuid"
    : "=a"(*eax), "=b"(*ebx), "=c"(*ecx), "=d"(*edx)
    : "a"(leaf));
}

/*
 * cpu_info_init
 * Detect CPU capabilities ONCE
 */
void cpu_info_init(void)
{
    uint32_t eax, ebx, ecx, edx;

    /* Vendor string */
    cpuid(0, &eax, &ebx, &ecx, &edx);
    ((uint32_t*)cpu_vendor)[0] = ebx;
    ((uint32_t*)cpu_vendor)[1] = edx;
    ((uint32_t*)cpu_vendor)[2] = ecx;
    cpu_vendor[12] = '\0';

    /* Feature info */
    cpuid(1, &eax, &ebx, &ecx, &edx);

    cpu_family = (eax >> 8) & 0xF;
    cpu_model  = (eax >> 4) & 0xF;

    has_apic   = (edx & (1 << 9)) != 0;
    has_x2apic = (ecx & (1 << 21)) != 0;
}

/*
 * cpu_info_print
 * Print detected CPU information
 */
void cpu_info_print(void)
{
    tty_write("CPU INFORMATION\n");
    tty_write("-------------------------\n");

    tty_write("Vendor: ");
    tty_write(cpu_vendor);
    tty_write("\n");

    tty_write("Family: ");
    tty_write_hex(cpu_family);
    tty_write("\n");

    tty_write("Model: ");
    tty_write_hex(cpu_model);
    tty_write("\n");

    tty_write("APIC: ");
    tty_write(has_apic ? "yes\n" : "no\n");

    tty_write("x2APIC: ");
    tty_write(has_x2apic ? "yes\n" : "no\n");

    tty_write("-------------------------\n");
}

/* Getters */

const char* cpu_info_get_vendor(void) { return cpu_vendor; }
bool cpu_info_has_apic(void)          { return has_apic; }
bool cpu_info_has_x2apic(void)        { return has_x2apic; }
uint32_t cpu_info_get_family(void)    { return cpu_family; }
uint32_t cpu_info_get_model(void)     { return cpu_model; }
