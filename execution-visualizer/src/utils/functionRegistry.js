/**
 * Builds a registry of functions from execution flow data so we can resolve
 * call names to file, line, and role (needs/uses).
 */

/** Known roles/needs for callees that aren't full blocks in the JSON */
const CALLEE_ROLES = {
  cpu_has_apic: 'Checks CPUID (leaf 1) for APIC feature flag. Used to ensure CPU supports APIC before init.',
  get_lapic_base: 'Reads IA32_APIC_BASE MSR to get LAPIC physical base address.',
  enable_lapic_msr: 'Enables LAPIC by setting the enable bit in IA32_APIC_BASE MSR.',
  lapic_write: 'Writes a 32-bit value to a LAPIC MMIO register. Used to configure timer, spurious, etc.',
  lapic_read: 'Reads a 32-bit value from a LAPIC MMIO register. Used for verification.',
  lapic_send_eoi: 'Sends End-Of-Interrupt to LAPIC. Required after handling an interrupt.',
  idt_set_gate: 'Sets one IDT entry: offset low/high, selector, type_attr. Called for each vector.',
  idt_load: 'Assembly: loads IDTR with LIDT. Makes the IDT active.',
  vga_entry: 'Builds 16-bit VGA cell: (char | (color << 8)). Used for every character written.',
  tty_putc: 'Writes one character to VGA; handles newline, backspace, wrap; may call tty_scroll.',
  tty_scroll: 'Scrolls screen up one line; clears last line.',
  ioapic_read: 'Reads I/O APIC register via indirect access (index then data).',
  ioapic_write: 'Writes I/O APIC register via indirect access.',
  ioapic_set_irq: 'Sets one redirection table entry (64-bit). Used when masking or enabling IRQs.',
  ioapic_enable_irq: 'Enables and routes one IRQ to a vector and CPU.',
  inb: 'Reads one byte from an x86 I/O port.',
  outb: 'Writes one byte to an x86 I/O port.',
  buffer_put: 'Puts a character into the keyboard ring buffer (interrupt context).',
  buffer_get: 'Gets next character from keyboard buffer; returns 0 if empty.',
  init_thread_pool: 'Marks all thread structs in the static pool as free.',
  stack_alloc: 'Allocates one 4KB stack after _kernel_end. Returns top address or null.',
  stack_free: 'Marks a stack slot as free in the stack allocator.',
  alloc_thread_struct: 'Returns an unused struct thread from the pool.',
  free_thread_struct: 'Returns a thread struct to the pool.',
  reap_thread: 'Frees a terminated thread: stack_free + free_thread_struct.',
  scheduler_pick_next: 'Dequeues next runnable thread from run queue; reaps zombies.',
  switch_to_thread: 'Assembly: saves current context, loads new stack, restores new context.',
  uptime_tick: 'Increments uptime_ticks and updates uptime_seconds every 100 ticks.',
  schedule: 'May call scheduler_pick_next and switch_to_thread. Drives preemptive/cooperative scheduling.',
  kstrcpy: 'Copies command string into a slot. Used before spawning command thread.',
  next_cmd_slot: 'Returns pointer to next command buffer slot (round-robin).',
  commands_init: 'Registers shell commands (no-op in current code).',
  commands_execute: 'Parses input and runs matching command handler.',
  skip_whitespace: 'Returns pointer to first non-space character.',
  starts_with: 'Returns true if string starts with prefix.',
  strlen: 'Returns length of string.',
};

/**
 * Extract function name from a call string like "lapic_write() (multiple times)" or "vga_entry".
 */
export function callNameFromString(s) {
  if (typeof s !== 'string') return null;
  const match = s.match(/^([a-zA-Z0-9_]+)/);
  return match ? match[1] : null;
}

/**
 * Build registry from execution data.
 * Returns { byName, byFile, getCallInfo(call, callerBlock) }.
 */
export function buildRegistry(data) {
  const byName = new Map();
  const byFile = new Map();

  const add = (name, info) => {
    if (!name) return;
    const existing = byName.get(name);
    if (!existing || (info.file && info.line != null)) {
      byName.set(name, { name, ...existing, ...info });
    }
    const file = (info.file || existing?.file);
    if (file) {
      if (!byFile.has(file)) byFile.set(file, []);
      if (!byFile.get(file).some((f) => f.name === name)) {
        byFile.get(file).push({ name, ...byName.get(name) });
      }
    }
  };

  (data?.kernelInit || []).forEach((block) => {
    add(block.name, {
      file: block.file,
      line: block.line,
      purpose: block.purpose,
      signature: block.signature,
      step: block.step,
      calledFrom: block.calledFrom,
    });
    const callerFile = block.file;
    const calls = block.calls;
    const callsList = Array.isArray(calls) ? calls : [];
    callsList.forEach((call) => {
      if (typeof call === 'string') {
        const name = callNameFromString(call);
        if (name) add(name, { file: callerFile, line: null, calledFromBlock: block.name });
      } else if (call && call.function) {
        add(call.function, {
          file: call.file || callerFile,
          line: call.line,
          signature: call.signature,
          times: call.times,
          calledFromBlock: block.name,
        });
      }
    });
  });

  (data?.steadyState || []).forEach((flow) => {
    (flow.functions || []).forEach((s) => {
      const match = s.match(/^([a-zA-Z0-9_]+)\s*\(([^)]+)\)/);
      if (match) {
        const name = match[1];
        const loc = match[2];
        const fileLine = loc.match(/^(.+):(\d+)$/);
        add(name, {
          file: fileLine ? fileLine[1] : loc,
          line: fileLine ? parseInt(fileLine[2], 10) : null,
          inFlow: flow.name,
        });
      }
    });
  });

  function getCallInfo(call, callerBlock) {
    let name;
    let file;
    let line;
    let times;
    let signature;
    if (typeof call === 'string') {
      name = callNameFromString(call);
      file = callerBlock?.file ?? null;
      line = null;
      times = call.includes('times') ? call.replace(/.*?(\d+).*/, '$1') || null : null;
      signature = null;
    } else if (call && call.function) {
      name = call.function;
      file = call.file || callerBlock?.file;
      line = call.line ?? null;
      times = call.times ?? null;
      signature = call.signature ?? null;
    } else {
      return null;
    }
    const fromRegistry = name ? byName.get(name) : null;
    const role = name ? CALLEE_ROLES[name] : null;
    return {
      name,
      file: file || fromRegistry?.file,
      line: line ?? fromRegistry?.line,
      times,
      signature: signature || fromRegistry?.signature,
      purpose: fromRegistry?.purpose,
      usedBy: callerBlock?.name ?? fromRegistry?.calledFromBlock,
      role,
    };
  }

  return { byName, byFile, getCallInfo };
}
