/* kernel/arch/x86_64/lapic.h */
#ifndef ARCH_X86_64_LAPIC_H
#define ARCH_X86_64_LAPIC_H

#include <stdint.h>
#include <stdbool.h>

/*
 * Local APIC (Advanced Programmable Interrupt Controller)
 *
 * Each CPU core has its own Local APIC for:
 * - Receiving interrupts from I/O APIC
 * - Local timer
 * - Inter-Processor Interrupts (IPI)
 * - Performance monitoring
 *
 * Access via Memory-Mapped I/O (MMIO) at physical address 0xFEE00000
 */

/* Local APIC Register Offsets (from base address) */
#define LAPIC_ID                0x020   /* Local APIC ID */
#define LAPIC_VERSION           0x030   /* Local APIC Version */
#define LAPIC_TPR               0x080   /* Task Priority Register */
#define LAPIC_APR               0x090   /* Arbitration Priority Register (read-only) */
#define LAPIC_PPR               0x0A0   /* Processor Priority Register (read-only) */
#define LAPIC_EOI               0x0B0   /* End of Interrupt */
#define LAPIC_RRD               0x0C0   /* Remote Read (read-only) */
#define LAPIC_LDR               0x0D0   /* Logical Destination */
#define LAPIC_DFR               0x0E0   /* Destination Format */
#define LAPIC_SPURIOUS          0x0F0   /* Spurious Interrupt Vector */
#define LAPIC_ISR_BASE          0x100   /* In-Service Register (8 registers) */
#define LAPIC_TMR_BASE          0x180   /* Trigger Mode Register (8 registers) */
#define LAPIC_IRR_BASE          0x200   /* Interrupt Request Register (8 registers) */
#define LAPIC_ESR               0x280   /* Error Status Register */
#define LAPIC_ICRLO             0x300   /* Interrupt Command Register (low 32 bits) */
#define LAPIC_ICRHI             0x310   /* Interrupt Command Register (high 32 bits) */
#define LAPIC_TIMER             0x320   /* Timer Local Vector Table Entry */
#define LAPIC_THERMAL           0x330   /* Thermal Sensor LVT */
#define LAPIC_PERF              0x340   /* Performance Counter LVT */
#define LAPIC_LINT0             0x350   /* Local Interrupt 0 LVT */
#define LAPIC_LINT1             0x360   /* Local Interrupt 1 LVT */
#define LAPIC_ERROR             0x370   /* Error LVT */
#define LAPIC_TIMER_INIT        0x380   /* Timer Initial Count */
#define LAPIC_TIMER_CURRENT     0x390   /* Timer Current Count (read-only) */
#define LAPIC_TIMER_DIV         0x3E0   /* Timer Divide Configuration */

/* Spurious Interrupt Vector Register bits */
#define LAPIC_SPURIOUS_ENABLE   0x100   /* Bit 8: APIC Software Enable */

/* LVT (Local Vector Table) Entry bits */
#define LAPIC_LVT_MASKED        0x10000 /* Bit 16: Interrupt masked */
#define LAPIC_LVT_PERIODIC      0x20000 /* Bit 17: Timer mode - periodic */
#define LAPIC_LVT_NMI           0x00400 /* Bits 8-10: Delivery mode - NMI */

/* Timer Divide Configuration values */
#define LAPIC_TIMER_DIV_1       0x0B    /* Divide by 1 */
#define LAPIC_TIMER_DIV_2       0x00    /* Divide by 2 */
#define LAPIC_TIMER_DIV_4       0x01    /* Divide by 4 */
#define LAPIC_TIMER_DIV_8       0x02    /* Divide by 8 */
#define LAPIC_TIMER_DIV_16      0x03    /* Divide by 16 */
#define LAPIC_TIMER_DIV_32      0x08    /* Divide by 32 */
#define LAPIC_TIMER_DIV_64      0x09    /* Divide by 64 */
#define LAPIC_TIMER_DIV_128     0x0A    /* Divide by 128 */

/* MSR (Model Specific Register) for APIC Base */
#define IA32_APIC_BASE_MSR      0x1B
#define IA32_APIC_BASE_ENABLE   (1 << 11)  /* Global APIC enable */
#define IA32_APIC_BASE_X2APIC   (1 << 10)  /* x2APIC mode */

/**
 * lapic_init - Initialize the Local APIC
 *
 * Enables the Local APIC and sets up basic configuration.
 * Must be called once per CPU core.
 */
void lapic_init(void);

/**
 * lapic_send_eoi - Send End of Interrupt signal
 *
 * CRITICAL: Must be called at the end of every interrupt handler!
 * Tells the APIC that interrupt processing is complete.
 */
void lapic_send_eoi(void);

/**
 * lapic_get_id - Get this CPU's Local APIC ID
 *
 * @return: APIC ID (0-255)
 *
 * Useful for identifying which CPU is running.
 */
uint32_t lapic_get_id(void);

/**
 * lapic_write - Write to a Local APIC register
 * @reg: Register offset (e.g., LAPIC_EOI)
 * @value: Value to write
 *
 * Low-level register access. Most code should use helper functions.
 */
void lapic_write(uint32_t reg, uint32_t value);

/**
 * lapic_read - Read from a Local APIC register
 * @reg: Register offset
 * @return: Register value
 */
uint32_t lapic_read(uint32_t reg);

/**
 * lapic_timer_init - Initialize the Local APIC timer
 * @vector: Interrupt vector to trigger (e.g., 32)
 * @frequency: Timer frequency in Hz (e.g., 100 for 100 Hz)
 *
 * Sets up a periodic timer interrupt.
 * Useful for preemptive multitasking.
 */
void lapic_timer_init(uint8_t vector, uint32_t frequency);

/**
 * lapic_timer_oneshot - Set up a one-shot timer
 * @vector: Interrupt vector
 * @ticks: Number of ticks until interrupt
 *
 * Fires once, then stops.
 */
void lapic_timer_oneshot(uint8_t vector, uint32_t ticks);

/**
 * lapic_timer_stop - Stop the Local APIC timer
 */
void lapic_timer_stop(void);

/**
 * cpu_has_apic - Check if CPU supports APIC
 * @return: true if APIC is supported
 *
 * Checks CPUID feature bit.
 */
bool cpu_has_apic(void);

/**
 * cpu_has_x2apic - Check if CPU supports x2APIC mode
 * @return: true if x2APIC is supported
 *
 * x2APIC is a newer mode with better performance.
 */
bool cpu_has_x2apic(void);

#endif /* ARCH_X86_64_LAPIC_H */
