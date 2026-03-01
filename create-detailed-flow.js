#!/usr/bin/env node
/**
 * COMPLETE Detailed Execution Flow Generator
 * Creates exhaustive documentation of every function call and connection
 */

const fs = require('fs');

// This will be a MASSIVE data structure with every detail
const detailedFlow = {
    kernelInit: [],
    steadyState: [],
    functions: {},
    callGraph: {}
};

// KERNEL INITIALIZATION - Step by step with complete call chains

// Step 1: tty_initialize() - COMPLETE ANALYSIS
detailedFlow.kernelInit.push({
    step: 1,
    name: 'tty_initialize',
    file: 'kernel/core/tty.c',
    line: 39,
    calledFrom: { file: 'kernel/core/kernel.c', line: 199, function: 'kernel_entry' },
    signature: 'void tty_initialize(void)',
    
    // What it does
    purpose: 'Initialize VGA text mode display - clears screen and sets up cursor',
    
    // Complete execution breakdown
    execution: [
        {
            step: 1,
            action: 'Initialize cursor position',
            code: 't_row = 0; t_column = 0;',
            variables: {
                't_row': { type: 'static size_t', value: 0, location: 'static data' },
                't_column': { type: 'static size_t', value: 0, location: 'static data' }
            }
        },
        {
            step: 2,
            action: 'Set text color',
            code: 't_color = 0x0F;',
            variables: {
                't_color': { type: 'static uint8_t', value: '0x0F (white on black)', location: 'static data' }
            }
        },
        {
            step: 3,
            action: 'Clear entire screen',
            code: 'for (y = 0; y < 25; y++) for (x = 0; x < 80; x++) vga_buffer[y*80+x] = vga_entry(\' \', 0x0F);',
            loop: {
                outer: 'y from 0 to 24 (25 rows)',
                inner: 'x from 0 to 79 (80 columns)',
                iterations: '2000 total (25 × 80)'
            },
            calls: [
                {
                    function: 'vga_entry',
                    file: 'kernel/core/tty.c',
                    line: 16,
                    type: 'static inline',
                    signature: 'static inline uint16_t vga_entry(char ch, uint8_t color)',
                    execution: [
                        'Takes character and color',
                        'Returns: (uint16_t)ch | ((uint16_t)color << 8)',
                        'Creates 16-bit VGA entry: low byte = char, high byte = color'
                    ],
                    called: '2000 times (once per screen position)'
                }
            ],
            memory: {
                operation: 'Write to VGA buffer',
                address: '0xB8000',
                accesses: [
                    'vga_buffer[0] through vga_buffer[1999]',
                    'Each write: 2 bytes (16-bit entry)',
                    'Total: 4000 bytes written'
                ],
                pointer: {
                    name: 'vga_buffer',
                    type: 'volatile uint16_t* const',
                    declaration: 'static volatile uint16_t* const vga_buffer = (volatile uint16_t*)0xB8000;',
                    why_pointer: 'Points to memory-mapped I/O region for VGA hardware',
                    points_to: 'Physical address 0xB8000 (VGA text mode buffer)',
                    location: 'Memory-mapped I/O (hardware region, not RAM)',
                    lifetime: 'Entire runtime (constant pointer)',
                    ownership: 'Hardware/VGA controller owns this memory region',
                    accessed_as: 'vga_buffer[y * V_WIDTH + x]',
                    note: 'volatile because hardware can change it, const because pointer never changes'
                }
            }
        }
    ],
    
    // What functions it calls
    calls: [
        {
            function: 'vga_entry',
            file: 'kernel/core/tty.c',
            line: 16,
            times: 2000,
            context: 'Called in nested loop to create VGA entries'
        }
    ],
    
    // What calls it
    calledBy: [
        { file: 'kernel/core/kernel.c', line: 199, function: 'kernel_entry' }
    ],
    
    // Memory operations
    memoryOperations: [
        {
            type: 'MMIO Write',
            address: '0xB8000',
            size: '4000 bytes',
            description: 'Writes to VGA text mode buffer (memory-mapped I/O)',
            hardware: 'VGA controller reads this to display on screen'
        }
    ],
    
    // Side effects
    sideEffects: [
        'Entire VGA screen cleared to black',
        'Cursor position set to (0,0)',
        'Text color initialized to white on black',
        'VGA hardware displays cleared screen'
    ],
    
    // Connections to other functions
    connections: {
        uses: ['vga_entry (tty.c:16)'],
        usedBy: ['kernel_entry (kernel.c:199)'],
        affects: ['tty_write (uses t_row, t_column, t_color)', 'tty_putc (uses same variables)']
    }
});

// Step 2: idt_init() - COMPLETE ANALYSIS
detailedFlow.kernelInit.push({
    step: 2,
    name: 'idt_init',
    file: 'kernel/arch/x86_64/idt.c',
    line: 42,
    calledFrom: { file: 'kernel/core/kernel.c', line: 206, function: 'kernel_entry' },
    signature: 'void idt_init(void)',
    
    purpose: 'Initialize Interrupt Descriptor Table - sets up interrupt handlers',
    
    execution: [
        {
            step: 1,
            action: 'Initialize IDT pointer structure',
            code: 'idtp.limit = (sizeof(struct idt_entry) * 256) - 1; idtp.base = (uint32_t)&idt;',
            variables: {
                'idtp': {
                    type: 'static struct idt_ptr',
                    location: 'static data section',
                    size: '6 bytes',
                    fields: {
                        'limit': { type: 'uint16_t', value: 2047, description: 'Size of IDT - 1' },
                        'base': { type: 'uint32_t', value: '&idt', description: 'Address of IDT array', is_pointer: true }
                    }
                },
                'idt': {
                    type: 'static struct idt_entry[256]',
                    location: 'static data section',
                    size: '2048 bytes (256 × 8 bytes)',
                    description: 'Array of interrupt descriptors'
                }
            },
            pointers: [
                {
                    name: '&idt',
                    type: 'struct idt_entry*',
                    why_pointer: 'Address of array needed for idtp.base',
                    points_to: 'Static idt array',
                    location: 'Static data section',
                    lifetime: 'entire runtime',
                    ownership: 'Kernel',
                    used_in: 'idtp.base = (uint32_t)&idt'
                }
            ]
        },
        {
            step: 2,
            action: 'Clear all IDT entries',
            code: 'for (int i = 0; i < 256; i++) { /* zero out idt[i] */ }',
            loop: {
                iterations: 256,
                action: 'Set each idt[i] entry to zero'
            }
        },
        {
            step: 3,
            action: 'Install exception handlers',
            calls: [
                {
                    function: 'idt_set_gate',
                    file: 'kernel/arch/x86_64/idt.c',
                    line: 33,
                    signature: 'static void idt_set_gate(uint8_t num, uint32_t handler, uint16_t selector, uint8_t flags)',
                    called: '4 times',
                    calls: [
                        {
                            num: 0,
                            handler: 'isr0',
                            selector: '0x08',
                            flags: '0x8E',
                            description: 'Divide by zero exception handler',
                            handlerLocation: 'isr.S:10 (assembly ISR stub)'
                        },
                        {
                            num: 14,
                            handler: 'isr14',
                            selector: '0x08',
                            flags: '0x8E',
                            description: 'Page fault exception handler',
                            handlerLocation: 'isr.S:17 (assembly ISR stub)'
                        },
                        {
                            num: 32,
                            handler: 'isr32',
                            selector: '0x08',
                            flags: '0x8E',
                            description: 'Timer interrupt handler',
                            handlerLocation: 'isr.S:24 (assembly ISR stub)'
                        },
                        {
                            num: 33,
                            handler: 'isr33',
                            selector: '0x08',
                            flags: '0x8E',
                            description: 'Keyboard interrupt handler',
                            handlerLocation: 'isr.S:31 (assembly ISR stub)'
                        }
                    ],
                    execution: [
                        'idt[num].offset_low = handler & 0xFFFF',
                        'idt[num].selector = selector',
                        'idt[num].zero = 0',
                        'idt[num].type_attr = flags',
                        'idt[num].offset_high = (handler >> 16) & 0xFFFF'
                    ],
                    accesses: 'Writes to idt[num] array element'
                }
            ]
        },
        {
            step: 4,
            action: 'Load IDT into CPU',
            code: 'idt_load((uint32_t)&idtp);',
            calls: [
                {
                    function: 'idt_load',
                    file: 'kernel/arch/x86_64/idt_load.S',
                    line: 2,
                    signature: 'void idt_load(uint32_t idtp_addr)',
                    parameters: [
                        {
                            name: 'idtp_addr',
                            type: 'uint32_t',
                            value: '&idtp',
                            is_pointer: false,
                            note: 'Address value passed on stack, not a pointer variable'
                        }
                    ],
                    execution: [
                        'mov 4(%esp), %eax - Get parameter from stack (skip return address)',
                        'lidt (%eax) - Load IDT register: CPU reads 6 bytes from address in EAX',
                        '  Reads idtp.limit (2 bytes)',
                        '  Reads idtp.base (4 bytes)',
                        '  Stores in CPU IDTR register',
                        'ret - Return'
                    ],
                    sideEffects: [
                        'CPU IDTR register now points to our IDT',
                        'Interrupts can now be handled',
                        'CPU will use this IDT for all interrupts'
                    ]
                }
            ],
            pointers: [
                {
                    name: '&idtp',
                    type: 'struct idt_ptr*',
                    why_pointer: 'Address passed to idt_load()',
                    points_to: 'Static idtp structure',
                    location: 'Static data section',
                    lifetime: 'function scope (parameter)',
                    ownership: 'Kernel',
                    used_in: 'idt_load((uint32_t)&idtp)'
                }
            ]
        }
    ],
    
    calls: [
        { function: 'idt_set_gate', file: 'kernel/arch/x86_64/idt.c', line: 33, times: 4 },
        { function: 'idt_load', file: 'kernel/arch/x86_64/idt_load.S', line: 2, times: 1 }
    ],
    
    calledBy: [
        { file: 'kernel/core/kernel.c', line: 206, function: 'kernel_entry' }
    ],
    
    memoryOperations: [
        {
            type: 'Static Data Initialization',
            address: '&idt',
            size: '2048 bytes',
            description: 'Initialize IDT array in static data section'
        },
        {
            type: 'CPU Register Write',
            register: 'IDTR',
            description: 'Load IDT pointer into CPU IDTR register via LIDT instruction'
        }
    ],
    
    sideEffects: [
        'IDT now configured with 4 interrupt handlers',
        'CPU can handle interrupts',
        'Exception handlers ready (divide by zero, page fault)',
        'Hardware interrupt handlers ready (timer, keyboard)'
    ],
    
    connections: {
        uses: ['idt_set_gate (idt.c:33)', 'idt_load (idt_load.S:2)', 'isr0, isr14, isr32, isr33 (isr.S)'],
        usedBy: ['kernel_entry (kernel.c:206)'],
        enables: ['Interrupt handling', 'Timer interrupts', 'Keyboard interrupts']
    }
});

// Save what we have so far
fs.writeFileSync('execution-flow-detailed-partial.json', JSON.stringify(detailedFlow, null, 2));
console.log('Partial detailed flow saved. This is a MASSIVE task - continuing...');
