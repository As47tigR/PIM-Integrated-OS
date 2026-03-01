; kernel/core/switch.asm - FIXED VERSION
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
    ; CRITICAL FIX: Get parameters BEFORE modifying stack
    mov eax, [esp + 4]   ; old_esp (pointer to save location)
    mov edx, [esp + 8]   ; new_esp (new stack pointer)

    ; Now we can modify the stack - eax and edx have our parameters

    ; Save current thread state (simulate interrupt frame)
    pushf                ; Save EFLAGS (includes IF flag!)
    push cs              ; Save CS
    push .return_point   ; Save return address (EIP)

    pusha                ; Save all general registers

    ; Now save the current ESP to old thread
    ; eax still points to old_esp location
    mov [eax], esp

    ; Switch to new thread's stack
    ; edx still has new_esp value
    mov esp, edx

    ; Restore new thread state
    popa                 ; Restore general registers
    iret                 ; Restore CS, EIP, EFLAGS (this restores IF flag!)

.return_point:
    ; When we switch back to this thread, we land here
    ret
