; kernel/core/switch.asm
; Context switch between threads

[BITS 32]

global switch_to_thread

;
; switch_to_thread - Switch from one thread to another
;
; void switch_to_thread(uint32_t* old_esp, uint32_t new_esp);
;
; This function:
; 1. Saves current thread's state (like an interrupt would)
; 2. Switches to new thread's stack
; 3. Restores new thread's state (like iret would)
;
switch_to_thread:
    ; Get parameters
    mov eax, [esp + 4]   ; old_esp (pointer to save location)
    mov edx, [esp + 8]   ; new_esp (new stack pointer)

    ; Save current thread state (simulate interrupt frame)
    pushf                ; Save EFLAGS
    push cs              ; Save CS
    push .return_point   ; Save return address (EIP)

    pusha                ; Save all general registers

    ; Save old ESP
    mov [eax], esp

    ; Switch to new thread's stack
    mov esp, edx

    ; Restore new thread state
    popa                 ; Restore general registers
    iret                 ; Restore CS, EIP, EFLAGS (jumps to new thread)

.return_point:
    ; When we switch back to this thread, we land here
    ret
