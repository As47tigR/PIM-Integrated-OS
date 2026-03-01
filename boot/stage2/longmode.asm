; ------------------------------------------------------------
; longmode.asm
; Switch from 32-bit protected mode to 64-bit long mode
; Kernel is linked at physical 0x00100000 (1 MiB)
; ------------------------------------------------------------

[BITS 32]

; ----------------------------
; Constants
; ----------------------------
KERNEL_ENTRY   equ 0x00100000

; ----------------------------
; Entry point (called from loader.asm)
; ----------------------------
global enter_long_mode

enter_long_mode:
    cli

; ============================================================
; 1. Enable A20 (fast method, port 0x92)
; ============================================================
    in   al, 0x92
    or   al, 0x02
    out  0x92, al

; ============================================================
; 2. Set up page tables (identity map first 2 MiB)
; ============================================================

    ; Clear page tables
    mov edi, pml4_table
    mov ecx, 4096 / 4
    xor eax, eax
    rep stosd

    ; PML4[0] -> PDPT
    mov eax, pdpt_table
    or  eax, 0x003              ; present | writable
    mov [pml4_table], eax

    ; PDPT[0] -> PD
    mov eax, pd_table
    or  eax, 0x003
    mov [pdpt_table], eax

    ; PD[0] -> 2 MiB page, identity mapped
    mov eax, 0x00000000
    or  eax, 0x083              ; present | writable | PS (2 MiB)
    mov [pd_table], eax

; ============================================================
; 3. Load PML4 into CR3
; ============================================================
    mov eax, pml4_table
    mov cr3, eax

; ============================================================
; 4. Enable PAE (CR4.PAE = 1)
; ============================================================
    mov eax, cr4
    or  eax, 1 << 5             ; PAE
    mov cr4, eax

; ============================================================
; 5. Enable long mode (IA32_EFER.LME = 1)
; ============================================================
    mov ecx, 0xC0000080         ; IA32_EFER MSR
    rdmsr
    or  eax, 1 << 8             ; LME
    wrmsr

; ============================================================
; 6. Enable paging (CR0.PG = 1)
; ============================================================
    mov eax, cr0
    or  eax, 1 << 31            ; PG
    mov cr0, eax

; ============================================================
; 7. Far jump into 64-bit code segment
; ============================================================
    jmp 0x08:long_mode_start


; ============================================================
; 64-bit mode
; ============================================================
[BITS 64]

long_mode_start:
    ; Reload data segment registers (flat)
    mov ax, 0x10
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    mov ss, ax

    ; Jump to kernel entry point (_start)
    mov rax, KERNEL_ENTRY
    jmp rax


; ============================================================
; Page tables (must be 4 KiB aligned)
; ============================================================
align 4096
pml4_table:
    times 512 dq 0

align 4096
pdpt_table:
    times 512 dq 0

align 4096
pd_table:
    times 512 dq 0
