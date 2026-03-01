#ifndef ARCH_X86_64_CPU_INFO_H
#define ARCH_X86_64_CPU_INFO_H

#include <stdint.h>
#include <stdbool.h>

/* Must be called ONCE during boot */
void cpu_info_init(void);

/* Safe to call anytime (menu, debug, etc.) */
void cpu_info_print(void);

/* Query functions */
const char* cpu_info_get_vendor(void);
bool cpu_info_has_apic(void);
bool cpu_info_has_x2apic(void);
uint32_t cpu_info_get_family(void);
uint32_t cpu_info_get_model(void);

#endif
