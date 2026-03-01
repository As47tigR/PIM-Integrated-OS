/* kernel/arch/x86_64/lapic.c - WITH TIMER DEBUG */
#include "lapic.h"
#include <kernel/tty.h>

/* Global pointer to Local APIC MMIO base */
static volatile uint32_t* lapic_base = 0;

/* MSR operations */
static inline uint64_t rdmsr(uint32_t msr)
{
    uint32_t low, high;
    __asm__ volatile("rdmsr" : "=a"(low), "=d"(high) : "c"(msr));
    return ((uint64_t)high << 32) | low;
}

static inline void wrmsr(uint32_t msr, uint64_t value)
{
    uint32_t low = value & 0xFFFFFFFF;
    uint32_t high = value >> 32;
    __asm__ volatile("wrmsr" : : "c"(msr), "a"(low), "d"(high));
}

/* CPUID operations */
static inline void cpuid(uint32_t leaf, uint32_t* eax, uint32_t* ebx,
                         uint32_t* ecx, uint32_t* edx)
{
    __asm__ volatile("cpuid"
    : "=a"(*eax), "=b"(*ebx), "=c"(*ecx), "=d"(*edx)
    : "a"(leaf));
}

bool cpu_has_apic(void)
{
    uint32_t eax, ebx, ecx, edx;
    cpuid(1, &eax, &ebx, &ecx, &edx);
    return (edx & (1 << 9)) != 0;
}

bool cpu_has_x2apic(void)
{
    uint32_t eax, ebx, ecx, edx;
    cpuid(1, &eax, &ebx, &ecx, &edx);
    return (ecx & (1 << 21)) != 0;
}

static uint64_t get_lapic_base(void)
{
    uint64_t apic_base = rdmsr(IA32_APIC_BASE_MSR);
    return apic_base & 0xFFFFF000ULL;
}

static void enable_lapic_msr(void)
{
    uint64_t apic_base = rdmsr(IA32_APIC_BASE_MSR);
    apic_base |= IA32_APIC_BASE_ENABLE;
    wrmsr(IA32_APIC_BASE_MSR, apic_base);
}

void lapic_write(uint32_t reg, uint32_t value)
{
    lapic_base[reg / 4] = value;
    __asm__ volatile("" ::: "memory");
}

uint32_t lapic_read(uint32_t reg)
{
    return lapic_base[reg / 4];
}

void lapic_init(void)
{
    if (!cpu_has_apic()) {
        return;
    }

    uint64_t apic_addr = get_lapic_base();
    lapic_base = (volatile uint32_t*)apic_addr;

    enable_lapic_msr();

    /* Enable APIC via Spurious Interrupt Vector Register */
    lapic_write(LAPIC_SPURIOUS, LAPIC_SPURIOUS_ENABLE | 0xFF);

    /* Disable all LVT entries initially */
    lapic_write(LAPIC_TIMER, LAPIC_LVT_MASKED);
    lapic_write(LAPIC_LINT0, LAPIC_LVT_MASKED);
    lapic_write(LAPIC_LINT1, LAPIC_LVT_MASKED);
    lapic_write(LAPIC_ERROR, LAPIC_LVT_MASKED);
    lapic_write(LAPIC_PERF, LAPIC_LVT_MASKED);

    /* Clear task priority */
    lapic_write(LAPIC_TPR, 0);

    /* Clear errors */
    lapic_write(LAPIC_ESR, 0);
    lapic_write(LAPIC_ESR, 0);
}

void lapic_send_eoi(void)
{
    lapic_write(LAPIC_EOI, 0);
}

uint32_t lapic_get_id(void)
{
    return (lapic_read(LAPIC_ID) >> 24) & 0xFF;
}

void lapic_timer_init(uint8_t vector, uint32_t frequency)
{
    /* CRITICAL: Proper initialization order for periodic timer:
     * 1. Mask the timer (stop it)
     * 2. Set divide configuration  
     * 3. Set LVT entry with periodic mode (but keep masked)
     * 4. Set INIT_COUNT (this copies to CURRENT_COUNT)
     * 5. Unmask the timer (start it)
     * 
     * IMPORTANT: In periodic mode, INIT_COUNT must remain non-zero.
     * The timer will auto-reload from INIT_COUNT when CURRENT_COUNT reaches 0.
     */
    
    /* Step 1: Mask timer to stop it */
    lapic_write(LAPIC_TIMER, LAPIC_LVT_MASKED);
    
    /* Step 2: Set divide value to 16 */
    lapic_write(LAPIC_TIMER_DIV, LAPIC_TIMER_DIV_16);
    
    /* Step 3: Calculate count value for desired frequency */
    /* 
     * The actual bus frequency varies by CPU. We'll use a reasonable estimate.
     * Typical values:
     * - Older CPUs: 100 MHz bus -> 6.25 MHz timer -> count = 62500 for 100 Hz
     * - Newer CPUs: 200 MHz bus -> 12.5 MHz timer -> count = 125000 for 100 Hz
     * 
     * Let's use a value that should work for most systems.
     * If it's too fast/slow, we can adjust.
     */
    uint32_t count;
    
    if (frequency == 100) {
        /* For 100 Hz, use a count that works for 100-133 MHz bus */
        /* This assumes ~8 MHz timer frequency (128 MHz bus / 16) */
        count = 80000;
    } else {
        /* For other frequencies, estimate based on typical bus */
        uint32_t estimated_timer_freq = 8000000;  /* 8 MHz (128 MHz bus / 16) */
        count = estimated_timer_freq / frequency;
        
        /* Sanity check */
        if (count == 0 || count > 0x7FFFFFFF) {
            count = 80000;  /* Safe default */
        }
    }

    /* Step 4: Set timer LVT entry - PERIODIC mode with vector (still masked) */
    /* CRITICAL: Set periodic mode BEFORE setting INIT_COUNT */
    uint32_t lvt_value = vector | LAPIC_LVT_PERIODIC | LAPIC_LVT_MASKED;
    lapic_write(LAPIC_TIMER, lvt_value);
    
    /* Small delay to ensure LVT write completes */
    for (volatile int i = 0; i < 100; i++);

    /* Step 5: Set initial count - this copies to CURRENT_COUNT */
    /* In periodic mode, this value will be reloaded automatically */
    lapic_write(LAPIC_TIMER_INIT, count);
    
    /* Ensure INIT_COUNT write completes */
    for (volatile int i = 0; i < 100; i++);
    
    /* Step 6: Unmask the timer - this starts periodic operation */
    /* Remove the MASKED bit to enable the timer */
    lvt_value = vector | LAPIC_LVT_PERIODIC;  /* Periodic mode, unmasked */
    lapic_write(LAPIC_TIMER, lvt_value);
    
    /* Verify the timer is configured correctly */
    uint32_t verify_lvt = lapic_read(LAPIC_TIMER);
    uint32_t verify_init = lapic_read(LAPIC_TIMER_INIT);
    
    /* If timer got masked or INIT_COUNT is 0, something went wrong */
    if ((verify_lvt & LAPIC_LVT_MASKED) || verify_init == 0) {
        /* Retry initialization */
        lapic_write(LAPIC_TIMER, vector | LAPIC_LVT_PERIODIC);
        lapic_write(LAPIC_TIMER_INIT, count);
        verify_init = lapic_read(LAPIC_TIMER_INIT);
    }
    
    /* Store INIT_COUNT value for safety checks in interrupt handler */
    extern uint32_t timer_init_count;  /* Defined in interrupts.c */
    timer_init_count = verify_init;
}

void lapic_timer_oneshot(uint8_t vector, uint32_t ticks)
{
    lapic_write(LAPIC_TIMER_DIV, LAPIC_TIMER_DIV_16);
    lapic_write(LAPIC_TIMER, vector);
    lapic_write(LAPIC_TIMER_INIT, ticks);
}

void lapic_timer_stop(void)
{
    lapic_write(LAPIC_TIMER_INIT, 0);
    lapic_write(LAPIC_TIMER, LAPIC_LVT_MASKED);
}
