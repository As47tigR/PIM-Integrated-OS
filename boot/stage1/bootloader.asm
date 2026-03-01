; ------------------------------------------------------------
; Stage 1 Bootloader (BIOS, LBA)
; Loads Stage 2 using INT 13h Extensions
; ------------------------------------------------------------
[BITS 16]
[ORG 0x7C00]

; -------------------------
; Data
; -------------------------
boot_drive:     db 0
disk_err:       db 0

; Disk Address Packet (DAP) for INT 13h AH=42h
dap:
    db 0x10                 ; size of DAP (16 bytes)
    db 0x00                 ; reserved
    dw 0x02                 ; number of sectors to read (Stage 2 = 2 sectors)
    dw 0x7E00               ; offset where Stage 2 is loaded
    dw 0x0000               ; segment
    dq 0x00000001           ; LBA = 1 (sector right after boot sector)

; -------------------------
; Code
; -------------------------
start:
    cli
    mov [boot_drive], dl    ; save BIOS boot drive
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00
    sti                     ; re-enable interrupts for BIOS calls

    ; Print 'B'
    mov ah, 0x0E
    mov al, 'B'
    mov bh, 0x00
    mov bl, 0x07
    int 0x10

    ; Check INT 13h extensions
    mov ah, 0x41
    mov bx, 0x55AA
    mov dl, [boot_drive]
    int 0x13
    jc no_ext
    cmp bx, 0xAA55
    jne no_ext

; -------------------------
; LBA Read using INT 13h Extensions
; -------------------------
    mov ah, 0x42            ; extended read
    mov dl, [boot_drive]
    mov si, dap
    int 0x13
    jc disk_error

    ; Jump to Stage 2
    jmp 0x0000:0x7E00

; -------------------------
; Disk error handler
; -------------------------
disk_error:
    mov [disk_err], ah
    mov ah, 0x0E
    mov al, 'E'
    int 0x10
    mov al, ' '
    int 0x10
    mov al, [disk_err]
    and al, 0x0F
    add al, '0'
    cmp al, '9'
    jle .print
    add al, 7
.print:
    int 0x10
    cli
    hlt
    jmp $

no_ext:
    mov ah, 0x0E
    mov al, 'N'             ; No extensions
    int 0x10
    cli
    hlt
    jmp $

; -------------------------
; Boot sector padding
; -------------------------
times 510 - ($ - $$) db 0
dw 0xAA55
