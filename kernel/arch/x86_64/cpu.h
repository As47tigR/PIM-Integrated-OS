#ifndef ARCH_X86_64_CPU_H
#define ARCH_X86_64_CPU_H

#include <stdint.h>
#include <stdbool.h>

void cpu_init(void);

const char* cpu_get_vendor(void);
bool cpu_has_apic(void);
bool cpu_has_x2apic(void);

uint32_t cpu_get_family(void);
uint32_t cpu_get_model(void);

#endif
