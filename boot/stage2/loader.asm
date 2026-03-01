; ------------------------------------------------------------
; Stage 2 Loader with Keyboard Gate
; ------------------------------------------------------------
[BITS 16]
[ORG 0x7E00]

KERNEL_OFFSET equ 0x00100000
KERNEL_SECTORS equ 64
KERNEL_LBA equ 3

start:
    cli
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7E00
    sti

    mov [boot_drive], dl

    ; Print 'L'
    mov ah, 0x0E
    mov al, 'L'
    int 0x10

    ; ---------- WAIT FOR KEY ----------
    call wait_for_key
    ; ----------------------------------

    call load_kernel

    ; Print 'K'
    mov ah, 0x0E
    mov al, 'K'
    int 0x10

    ; Enter protected mode
    cli
    lgdt [gdt_descriptor]

    mov eax, cr0
    or eax, 1
    mov cr0, eax

    jmp CODE_SEG:protected_mode

; ============================================================
; Keyboard wait (ENTER = boot, ESC = halt)
; ============================================================
wait_for_key:
    mov ah, 0x0E
    mov al, 'S'  ; STAGE 2 INITIATE ASX?
    int 0x10
    mov al, 'T'
    int 0x10
    mov al, 'A'
    int 0x10
    mov al, 'G'
    int 0x10
    mov al, 'E'
    int 0x10
    mov al, ' '
    int 0x10
    mov al, '2'
    int 0x10
    mov al, ' '
    int 0x10
    mov al, 'I'
    int 0x10
    mov al, 'N'
    int 0x10
    mov al, 'I'
    int 0x10
    mov al, 'T'
    int 0x10
    mov al, 'I'
    int 0x10
    mov al, 'A'
    int 0x10
    mov al, 'T'
    int 0x10
    mov al, 'E'
    int 0x10
    mov al, ' '
    int 0x10
    mov al, 'A'
    int 0x10
    mov al, 'S'
    int 0x10
    mov al, 'X'
    int 0x10
    mov al, '?'
    int 0x10

.wait:
    mov ah, 0x00
    int 0x16            ; BIOS keyboard

    cmp al, 13          ; ENTER
    je .boot
    cmp al, 27          ; ESC
    je .halt
    jmp .wait

.boot:
    ret

.halt:
    cli
    hlt
    jmp $

; ============================================================
; Disk load
; ============================================================
load_kernel:
    pusha

    mov byte [dap_kernel], 0x10
    mov byte [dap_kernel + 1], 0x00
    mov word [dap_kernel + 2], KERNEL_SECTORS
    mov word [dap_kernel + 4], 0x0000
    mov word [dap_kernel + 6], 0x1000
    mov dword [dap_kernel + 8], KERNEL_LBA
    mov dword [dap_kernel + 12], 0

    mov ah, 0x42
    mov dl, [boot_drive]
    mov si, dap_kernel
    int 0x13
    jc disk_error

    popa
    ret

disk_error:
    mov ah, 0x0E
    mov al, 'E'
    int 0x10
    cli
    hlt
    jmp $

; ============================================================
; GDT
; ============================================================
align 4
gdt_start:
    dd 0x00000000
    dd 0x00000000

    ; Code segment (0x08)
    dw 0xFFFF
    dw 0x0000
    db 0x00
    db 0x9A
    db 0xCF
    db 0x00

    ; Data segment (0x10)
    dw 0xFFFF
    dw 0x0000
    db 0x00
    db 0x92
    db 0xCF
    db 0x00

gdt_end:

gdt_descriptor:
    dw gdt_end - gdt_start - 1
    dd gdt_start

CODE_SEG equ 0x08
DATA_SEG equ 0x10

boot_drive: db 0
dap_kernel: times 16 db 0

; ============================================================
; 32-bit Protected Mode
; ============================================================
[BITS 32]
protected_mode:
    mov ax, DATA_SEG
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    mov ss, ax
    mov esp, 0x90000

    mov edi, 0xB8000
    mov ecx, 80*25
    mov ax, 0x0F20
    rep stosw

    mov word [0xB8000], 0x0F50  ; 'P'

    mov esi, 0x10000
    mov edi, KERNEL_OFFSET
    mov ecx, KERNEL_SECTORS * 512
    shr ecx, 2
    rep movsd

    in al, 0x92
    or al, 0x02
    out 0x92, al

    mov word [0xB8002], 0x0F4A  ; 'J'

    jmp CODE_SEG:KERNEL_OFFSET

halt:
    hlt
    jmp halt

times 1024 - ($ - $$) db 0
