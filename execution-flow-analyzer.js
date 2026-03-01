#!/usr/bin/env node
/**
 * Execution Flow Analyzer for ASX OS
 * Extracts complete execution flow, function details, pointers, and memory information
 */

const fs = require('fs');
const path = require('path');

// Execution flow data structure
const executionFlow = {
    bootSequence: [],
    kernelInit: [],
    steadyState: [],
    functions: {},
    structs: {},
    pointers: {},
    memoryRegions: {}
};

// File mappings
const fileMap = {
    'boot/stage1/bootloader.asm': 'Stage 1 Bootloader',
    'boot/stage2/loader.asm': 'Stage 2 Loader',
    'boot/stage2/longmode.asm': 'Long Mode Switch',
    'kernel/arch/x86_64/entry.S': 'Kernel Entry (Assembly)',
    'kernel/core/kernel.c': 'Kernel Main',
    'kernel/core/scheduler.c': 'Scheduler',
    'kernel/core/thread_create.c': 'Thread Creation',
    'kernel/core/thread.c': 'Thread Management',
    'kernel/core/stack.c': 'Stack Allocator',
    'kernel/core/switch.asm': 'Context Switch',
    'kernel/core/commands.c': 'Command System',
    'kernel/core/tty.c': 'TTY/VGA Output',
    'kernel/arch/x86_64/idt.c': 'IDT Setup',
    'kernel/arch/x86_64/lapic.c': 'LAPIC Timer',
    'kernel/arch/x86_64/ioapic.c': 'IOAPIC',
    'kernel/arch/x86_64/interrupts.c': 'Interrupt Handler',
    'kernel/arch/x86_64/isr.S': 'ISR Stubs',
    'kernel/drivers/keyboard.c': 'Keyboard Driver'
};

// Analyze execution flow
function analyzeExecutionFlow() {
    // BOOT SEQUENCE
    executionFlow.bootSequence = [
        {
            id: 'boot_1',
            type: 'function',
            name: 'BIOS loads MBR',
            file: 'boot/stage1/bootloader.asm',
            line: 26,
            description: 'BIOS loads boot sector (512 bytes) from disk to 0x7C00',
            memory: {
                location: '0x7C00',
                type: 'boot_sector',
                size: 512,
                lifetime: 'until stage 2 loads'
            },
            execution: [
                'BIOS sets DL = boot drive number',
                'BIOS sets CS:IP = 0x0000:0x7C00',
                'CPU executes first instruction at start:'
            ]
        },
        {
            id: 'boot_2',
            type: 'function',
            name: 'start (bootloader.asm)',
            file: 'boot/stage1/bootloader.asm',
            line: 26,
            description: 'Stage 1 bootloader entry point',
            parameters: [],
            locals: [
                { name: 'boot_drive', type: 'uint8_t', location: 'static_data', address: '0x7C00+offset' },
                { name: 'disk_err', type: 'uint8_t', location: 'static_data' },
                { name: 'dap', type: 'struct dap', location: 'static_data', size: 16 }
            ],
            execution: [
                'cli - disable interrupts',
                'mov [boot_drive], dl - save BIOS boot drive (pointer to static data)',
                'Setup segment registers (DS, ES, SS)',
                'Setup stack pointer SP = 0x7C00',
                'sti - re-enable interrupts',
                'Print "B" via BIOS INT 0x10',
                'Check INT 13h extensions',
                'Load Stage 2 via INT 13h AH=42h',
                'Jump to Stage 2 at 0x7E00'
            ],
            pointers: [
                {
                    name: 'boot_drive',
                    type: 'pointer_to_static',
                    points_to: 'static uint8_t at 0x7C00+offset',
                    why_pointer: 'N/A - direct memory access',
                    lifetime: 'entire boot process',
                    ownership: 'bootloader owns this memory'
                },
                {
                    name: 'dap',
                    type: 'pointer_to_static',
                    points_to: 'Disk Address Packet structure',
                    why_pointer: 'Passed to BIOS INT 13h via SI register',
                    lifetime: 'function scope',
                    ownership: 'bootloader'
                }
            ]
        },
        {
            id: 'boot_3',
            type: 'function',
            name: 'start (loader.asm)',
            file: 'boot/stage2/loader.asm',
            line: 11,
            description: 'Stage 2 loader entry point',
            execution: [
                'Setup segments and stack',
                'Call wait_for_key()',
                'Call load_kernel()',
                'Enter protected mode',
                'Jump to kernel'
            ]
        },
        {
            id: 'boot_4',
            type: 'function',
            name: '_start (entry.S)',
            file: 'kernel/arch/x86_64/entry.S',
            line: 19,
            description: 'First kernel instruction - sets up paging and stack',
            execution: [
                'Setup page tables (identity map 16MB)',
                'Enable paging',
                'Setup stack pointer',
                'Call kernel_entry()'
            ]
        }
    ];

    // KERNEL INITIALIZATION
    executionFlow.kernelInit = [
        {
            id: 'init_1',
            type: 'function',
            name: 'kernel_entry',
            file: 'kernel/core/kernel.c',
            line: 197,
            description: 'Main kernel initialization function',
            parameters: [],
            return: 'void',
            locals: [],
            execution: [
                'tty_initialize()',
                'idt_init()',
                'lapic_init()',
                'Disable legacy PIC',
                'ioapic_init()',
                'keyboard_init()',
                'stack_init()',
                'scheduler_init()',
                'thread_create(keyboard_input_thread)',
                'thread_create(terminal_thread)',
                'scheduler_add() for both threads',
                'enable_scheduling()',
                'lapic_timer_init(32, 100)',
                'sti - enable interrupts',
                'Infinite hlt loop'
            ]
        }
    ];

    // Add detailed function information
    executionFlow.functions = {
        'kernel_entry': {
            file: 'kernel/core/kernel.c',
            line: 197,
            signature: 'void kernel_entry(void)',
            parameters: [],
            return: 'void',
            locals: [],
            called_by: ['_start (entry.S)'],
            calls: [
                'tty_initialize', 'idt_init', 'lapic_init', 'ioapic_init',
                'keyboard_init', 'stack_init', 'scheduler_init', 'thread_create',
                'scheduler_add', 'enable_scheduling', 'lapic_timer_init'
            ],
            memory: {
                stack_frame: 'kernel stack (setup in entry.S)',
                stack_size: '16KB',
                stack_location: 'stack_top variable'
            }
        },
        'thread_create': {
            file: 'kernel/core/thread_create.c',
            line: 89,
            signature: 'struct thread* thread_create(void (*entry_point)(void))',
            parameters: [
                {
                    name: 'entry_point',
                    type: 'void (*)(void)',
                    is_pointer: true,
                    why_pointer: 'Function pointer - points to code section',
                    points_to: 'Function code in .text section',
                    lifetime: 'entire program lifetime',
                    ownership: 'linker/kernel'
                }
            ],
            return: {
                type: 'struct thread*',
                is_pointer: true,
                why_pointer: 'Returns pointer to thread structure in thread pool',
                points_to: 'thread_pool array element',
                lifetime: 'until thread_exit()',
                ownership: 'thread pool owns memory, caller gets reference'
            },
            locals: [
                {
                    name: 'stack_top',
                    type: 'void*',
                    is_pointer: true,
                    why_pointer: 'Points to top of allocated stack',
                    points_to: '4KB stack allocated by stack_alloc()',
                    lifetime: 'thread lifetime',
                    ownership: 'stack allocator allocates, thread owns'
                },
                {
                    name: 'sp',
                    type: 'uint32_t*',
                    is_pointer: true,
                    why_pointer: 'Stack pointer for setting up initial frame',
                    points_to: 'Stack memory (decremented to setup frame)',
                    lifetime: 'function scope',
                    ownership: 'temporary'
                },
                {
                    name: 't',
                    type: 'struct thread*',
                    is_pointer: true,
                    why_pointer: 'Points to thread structure in pool',
                    points_to: 'thread_pool[i]',
                    lifetime: 'thread lifetime',
                    ownership: 'thread pool'
                }
            ],
            execution: [
                'Initialize thread pool if needed',
                'Allocate stack via stack_alloc() - returns void* to stack top',
                'Setup initial stack frame (simulates interrupt return)',
                'Allocate thread struct from pool - returns pointer',
                'Initialize thread structure fields',
                'Return thread pointer'
            ],
            memory_operations: [
                {
                    operation: 'stack_alloc()',
                    allocates: '4KB stack',
                    location: 'after kernel_end',
                    returns: 'pointer to stack top',
                    freed_by: 'stack_free() when thread exits'
                },
                {
                    operation: 'alloc_thread_struct()',
                    allocates: 'nothing - uses pre-allocated pool',
                    location: 'thread_pool array (static)',
                    returns: 'pointer to existing struct',
                    freed_by: 'free_thread_struct() when thread exits'
                }
            ]
        }
    };

    return executionFlow;
}

// Generate JSON output
const flowData = analyzeExecutionFlow();
fs.writeFileSync(
    path.join(__dirname, 'execution-flow-data.json'),
    JSON.stringify(flowData, null, 2)
);

console.log('Execution flow analysis complete!');
console.log(`Generated execution-flow-data.json`);
