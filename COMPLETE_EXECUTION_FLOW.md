# ASX OS - COMPLETE Execution Flow Documentation

**EVERY function call traced with complete details**

---

## KERNEL INITIALIZATION - Complete Step-by-Step

### Step 1: tty_initialize()

**File**: `kernel/core/tty.c:39`  
**Called From**: `kernel/core/kernel.c:199` (`kernel_entry`)  
**Signature**: `void tty_initialize(void)`

#### What It Does
Initializes VGA text mode display by clearing the entire screen and setting up cursor position and text color.

#### Complete Execution Breakdown

**Line 41**: `t_row = 0;`
- **Variable**: `t_row` (static size_t)
- **Location**: Static data section
- **Initial Value**: 0
- **Purpose**: Set cursor to top row
- **Accessed By**: `tty_putc`, `tty_scroll`, `tty_write`, `tty_clear`
- **Lifetime**: Entire runtime
- **Is Pointer**: No (value)

**Line 42**: `t_column = 0;`
- **Variable**: `t_column` (static size_t)
- **Location**: Static data section
- **Initial Value**: 0
- **Purpose**: Set cursor to left column
- **Accessed By**: `tty_putc`, `tty_write`
- **Lifetime**: Entire runtime
- **Is Pointer**: No (value)

**Line 43**: `t_color = 0x0F;`
- **Variable**: `t_color` (static uint8_t)
- **Location**: Static data section
- **Initial Value**: 0x0F (white foreground, black background)
- **Purpose**: Set text color attribute
- **Format**: Low 4 bits = foreground (0xF = white), High 4 bits = background (0x0 = black)
- **Accessed By**: `tty_putc`, `vga_entry`, `tty_scroll`, `tty_set_color`
- **Lifetime**: Entire runtime
- **Is Pointer**: No (value)

**Lines 45-50**: Clear screen loop
```c
for (size_t y = 0; y < V_HEIGHT; y++) {
    for (size_t x = 0; x < V_WIDTH; x++) {
        vga_buffer[y * V_WIDTH + x] = vga_entry(' ', t_color);
    }
}
```

**Outer Loop** (Line 45):
- **Variable**: `y` (size_t, local)
- **Range**: 0 to 24 (25 iterations)
- **Condition**: `y < V_HEIGHT` (V_HEIGHT = 25)
- **Purpose**: Iterate through screen rows

**Inner Loop** (Line 46):
- **Variable**: `x` (size_t, local)
- **Range**: 0 to 79 (80 iterations)
- **Condition**: `x < V_WIDTH` (V_WIDTH = 80)
- **Purpose**: Iterate through screen columns
- **Total Iterations**: 25 × 80 = 2000

**Line 47**: `vga_buffer[y * V_WIDTH + x] = vga_entry(' ', t_color);`

**vga_buffer Pointer**:
- **Type**: `volatile uint16_t* const`
- **Declaration**: `static volatile uint16_t* const vga_buffer = (volatile uint16_t*)0xB8000;` (tty.c:9)
- **Why Pointer**: Points to memory-mapped I/O region for VGA hardware
- **Why Volatile**: Hardware can modify this memory, compiler must not optimize reads/writes
- **Why Const**: Pointer value never changes (always points to 0xB8000)
- **Points To**: Physical address 0xB8000 (VGA text mode buffer)
- **Location**: Memory-mapped I/O (hardware region, not system RAM)
- **Size**: 80 × 25 × 2 = 4000 bytes
- **Lifetime**: Entire runtime (constant pointer)
- **Ownership**: Hardware/VGA controller owns this memory region
- **Accessed As**: `vga_buffer[y * V_WIDTH + x]`
- **Note**: CPU writes here, VGA controller reads to display on screen

**vga_entry() Call**:
- **File**: `kernel/core/tty.c:16`
- **Signature**: `static inline uint16_t vga_entry(char ch, uint8_t color)`
- **Called**: 2000 times (once per screen position)
- **Parameters**:
  - `ch`: `char` = `' '` (space character)
  - `color`: `uint8_t` = `t_color` (0x0F)
- **Execution**:
  1. Takes character (' ') and color (0x0F)
  2. Returns: `(uint16_t)ch | ((uint16_t)color << 8)`
  3. Result: `0x0F20`
     - Low byte (0x20) = ASCII space character
     - High byte (0x0F) = color attribute (white on black)
- **Return**: `uint16_t` = 0x0F20
- **Is Pointer**: No (returns value)

**Memory Write Operation**:
- **Type**: MMIO Write (Memory-Mapped I/O)
- **Address**: `0xB8000 + (y * 80 + x) * 2`
- **Value Written**: `0x0F20` (space with white on black)
- **Total Writes**: 2000
- **Total Bytes**: 4000 bytes
- **Hardware Effect**: VGA controller displays cleared screen

#### Function Calls Made
- `vga_entry()` - Called 2000 times (tty.c:16)

#### Called By
- `kernel_entry()` - kernel/core/kernel.c:199

#### Memory Operations
1. **MMIO Write to 0xB8000**
   - Size: 4000 bytes
   - Operations: 2000 writes
   - Effect: Clears entire VGA screen

#### Side Effects
- Entire VGA screen cleared to black background
- Cursor position set to (0, 0)
- Text color initialized to white on black
- VGA hardware displays cleared screen
- Ready for text output

#### Connections
- **Uses**: `vga_entry()` (tty.c:16), `vga_buffer` pointer (tty.c:9)
- **Used By**: `kernel_entry()` (kernel.c:199)
- **Affects**: `tty_write()`, `tty_putc()`, `tty_scroll()` (all use `t_row`, `t_column`, `t_color`)
- **Enables**: VGA text output, screen display, terminal interface

---

### Step 2: tty_clear()

**File**: `kernel/core/tty.c:57`  
**Called From**: `kernel/core/kernel.c:200` (`kernel_entry`)  
**Signature**: `void tty_clear(void)`

#### What It Does
Clears the screen again and resets cursor (redundant but safe - ensures clean state).

#### Complete Execution Breakdown

**Line 59**: `t_row = 0;`
- Same as `tty_initialize()` - resets cursor row

**Line 60**: `t_column = 0;`
- Same as `tty_initialize()` - resets cursor column

**Lines 62-67**: Clear screen loop (identical to `tty_initialize()`)
- Same nested loops
- Same `vga_entry()` calls (2000 times)
- Same memory writes to `vga_buffer`

#### Function Calls Made
- `vga_entry()` - Called 2000 times (tty.c:16)

#### Called By
- `kernel_entry()` - kernel/core/kernel.c:200
- `terminal_thread()` - kernel/core/kernel.c:148 (after system stabilizes)

#### Connections
- **Uses**: `vga_entry()`, `vga_buffer`
- **Same as**: `tty_initialize()` (duplicate functionality)

---

### Step 3: tty_write() - Multiple Calls

**File**: `kernel/core/tty.c:113`  
**Called From**: Multiple places in `kernel_entry()`  
**Signature**: `void tty_write(const char* str)`

#### What It Does
Writes a null-terminated string to the VGA display.

#### Parameters
- `str`: `const char*` - Pointer to string
  - **Why Pointer**: Points to string data (could be in static data, stack, or code)
  - **Points To**: String characters in memory
  - **Location**: Depends on caller (usually string literal in code section)
  - **Lifetime**: String lifetime (usually entire runtime for literals)
  - **Ownership**: Caller owns string, function reads only
  - **Is Pointer**: Yes

#### Complete Execution Breakdown

**Line 115**: `for (size_t i = 0; str[i]; i++)`
- **Loop**: Iterate through string until null terminator
- **Variable**: `i` (size_t, local)
- **Condition**: `str[i] != '\0'`
- **Purpose**: Process each character

**Line 116**: `tty_putc(str[i]);`
- **Calls**: `tty_putc()` for each character
- **Parameter**: `str[i]` - Character at index i
- **Is Pointer**: No (character value, not pointer)

**tty_putc() Function** (tty.c:79):
- **Signature**: `static void tty_putc(char c)`
- **Purpose**: Write single character to VGA
- **Execution**:
  1. **Line 82**: Handle newline (`c == '\n'`)
     - Reset `t_column = 0`
     - Increment `t_row++`
     - If `t_row >= V_HEIGHT`: Call `tty_scroll()`
  2. **Line 91**: Handle backspace (`c == '\b'`)
     - If `t_column > 0`: Decrement `t_column--`
     - Write space: `vga_buffer[t_row * V_WIDTH + t_column] = vga_entry(' ', t_color)`
  3. **Line 101**: Regular character
     - Write: `vga_buffer[t_row * V_WIDTH + t_column] = vga_entry(c, t_color)`
     - Increment `t_column++`
     - If `t_column >= V_WIDTH`: Wrap to next line
       - `t_column = 0`
       - `t_row++`
       - If `t_row >= V_HEIGHT`: Call `tty_scroll()`

**tty_scroll() Function** (tty.c:21):
- **Signature**: `static void tty_scroll(void)`
- **Purpose**: Scroll screen up by one line
- **Execution**:
  1. **Lines 23-28**: Copy each line up
     - Loop: `y from 1 to 24`
     - Loop: `x from 0 to 79`
     - Copy: `vga_buffer[(y-1)*V_WIDTH+x] = vga_buffer[y*V_WIDTH+x]`
  2. **Lines 31-34**: Clear last line
     - Loop: `x from 0 to 79`
     - Write: `vga_buffer[(V_HEIGHT-1)*V_WIDTH+x] = vga_entry(' ', t_color)`
  3. **Line 36**: `t_row = V_HEIGHT - 1`

#### Function Calls Made
- `tty_putc()` - Called once per character in string
- `tty_scroll()` - Called when screen fills (via `tty_putc`)
- `vga_entry()` - Called for each character (via `tty_putc`)

#### Called By (in kernel_entry)
- Line 201: `tty_write("========================================\n")`
- Line 202: `tty_write("  ASX OS - BOOTING\n")`
- Line 203: `tty_write("========================================\n\n")`
- Line 205: `tty_write("[1/11] IDT...")`
- Line 207: `tty_write("OK\n")`
- ... (many more calls)

#### Memory Operations
- MMIO writes to `vga_buffer` for each character
- Reads from `str` pointer (string data)

#### Pointers
- `str`: `const char*` - Points to string data
- `vga_buffer`: `volatile uint16_t* const` - Points to VGA MMIO

---

### Step 4: idt_init()

**File**: `kernel/arch/x86_64/idt.c:42`  
**Called From**: `kernel/core/kernel.c:206` (`kernel_entry`)  
**Signature**: `void idt_init(void)`

#### What It Does
Initializes the Interrupt Descriptor Table (IDT) - sets up interrupt handlers for exceptions and hardware interrupts.

#### Complete Execution Breakdown

**Static Variables**:
- `idt`: `static struct idt_entry[256]` (idt.c:20)
  - **Location**: Static data section
  - **Size**: 256 × 8 bytes = 2048 bytes
  - **Purpose**: Array of interrupt descriptors (one per interrupt vector 0-255)
  - **Is Pointer**: No (array, not pointer)
- `idtp`: `static struct idt_ptr` (idt.c:21)
  - **Location**: Static data section
  - **Size**: 6 bytes
  - **Purpose**: IDT pointer structure for LIDT instruction
  - **Is Pointer**: No (structure, not pointer)

**Line 45**: `idtp.limit = (sizeof(struct idt_entry) * 256) - 1;`
- **Calculation**: `(8 × 256) - 1 = 2047`
- **Purpose**: Set IDT size limit (CPU needs size - 1)

**Line 46**: `idtp.base = (uint32_t)&idt;`
- **Pointer Operation**: Takes address of `idt` array
- **&idt**: Address of first element of `idt` array
  - **Type**: `struct idt_entry*` (implicitly converted to uint32_t)
  - **Why Pointer**: Address needed for CPU IDTR register
  - **Points To**: Static `idt` array in data section
  - **Location**: Static data section
  - **Lifetime**: Entire runtime
  - **Ownership**: Kernel
- **Stored In**: `idtp.base` field

**Lines 49-55**: Clear all IDT entries
```c
for (int i = 0; i < 256; i++) {
    idt[i].offset_low = 0;
    idt[i].selector = 0;
    idt[i].zero = 0;
    idt[i].type_attr = 0;
    idt[i].offset_high = 0;
}
```
- **Loop**: 256 iterations
- **Action**: Zero out each IDT entry
- **Memory**: Writes to static `idt` array

**Line 58**: `idt_set_gate(0, (uint32_t)isr0, 0x08, 0x8E);`
- **Function**: `idt_set_gate()` (static, idt.c:33)
- **Parameters**:
  - `num`: 0 (Divide by zero exception)
  - `handler`: `(uint32_t)isr0` - Address of ISR handler
    - **isr0**: External function (isr.S:10)
    - **Type**: Function address (not a pointer variable)
    - **Why uint32_t**: Address value, not pointer type
  - `selector`: 0x08 (Kernel code segment)
  - `flags`: 0x8E (Interrupt gate, DPL 0, Present)

**idt_set_gate() Function** (idt.c:33):
- **Signature**: `static void idt_set_gate(uint8_t num, uint32_t handler, uint16_t selector, uint8_t flags)`
- **Purpose**: Set one IDT entry
- **Execution**:
  - `idt[num].offset_low = handler & 0xFFFF` - Low 16 bits of handler address
  - `idt[num].selector = selector` - Code segment selector
  - `idt[num].zero = 0` - Reserved field
  - `idt[num].type_attr = flags` - Type and attributes
  - `idt[num].offset_high = (handler >> 16) & 0xFFFF` - High 16 bits
- **Memory**: Writes to `idt[num]` array element
- **Called**: 4 times (for vectors 0, 14, 32, 33)

**Line 59**: `idt_set_gate(14, (uint32_t)isr14, 0x08, 0x8E);`
- **Vector**: 14 (Page fault exception)
- **Handler**: `isr14` (isr.S:17)

**Line 62**: `idt_set_gate(32, (uint32_t)isr32, 0x08, 0x8E);`
- **Vector**: 32 (Timer interrupt, IRQ0)
- **Handler**: `isr32` (isr.S:24)

**Line 63**: `idt_set_gate(33, (uint32_t)isr33, 0x08, 0x8E);`
- **Vector**: 33 (Keyboard interrupt, IRQ1)
- **Handler**: `isr33` (isr.S:31)

**Line 66**: `idt_load((uint32_t)&idtp);`
- **Function**: `idt_load()` (external, idt_load.S:2)
- **Parameter**: `(uint32_t)&idtp`
  - **&idtp**: Address of `idtp` structure
  - **Type**: `struct idt_ptr*` (converted to uint32_t)
  - **Why Pointer**: Address needed for LIDT instruction
  - **Points To**: Static `idtp` structure
  - **Location**: Static data section
  - **Lifetime**: Function scope (parameter)
  - **Ownership**: Kernel

**idt_load() Function** (idt_load.S:2):
- **Signature**: `void idt_load(uint32_t idtp_addr)`
- **File**: `kernel/arch/x86_64/idt_load.S`
- **Assembly Code**:
  ```asm
  mov 4(%esp), %eax    ; Get parameter from stack (skip return address)
  lidt (%eax)          ; Load IDT register from address in EAX
  ret                  ; Return
  ```
- **Execution**:
  1. Get parameter from stack: `mov 4(%esp), %eax`
     - Stack layout: [return_addr][idtp_addr]
     - Skip return address (4 bytes), get idtp_addr
  2. Load IDT: `lidt (%eax)`
     - CPU reads 6 bytes from address in EAX
     - Reads `idtp.limit` (2 bytes)
     - Reads `idtp.base` (4 bytes)
     - Stores in CPU IDTR register
  3. Return: `ret`
- **Side Effects**:
  - CPU IDTR register now points to our IDT
  - Interrupts can now be handled
  - CPU will use this IDT for all interrupts

#### Function Calls Made
- `idt_set_gate()` - Called 4 times (idt.c:33)
- `idt_load()` - Called 1 time (idt_load.S:2)

#### External References
- `isr0` - isr.S:10 (Divide by zero handler)
- `isr14` - isr.S:17 (Page fault handler)
- `isr32` - isr.S:24 (Timer interrupt handler)
- `isr33` - isr.S:31 (Keyboard interrupt handler)

#### Memory Operations
1. **Static Data Initialization**
   - Address: `&idt`
   - Size: 2048 bytes
   - Operations: Initialize IDT array
2. **CPU Register Write**
   - Register: IDTR
   - Operation: LIDT instruction loads IDT pointer

#### Pointers
- `&idt`: Address of IDT array (stored in `idtp.base`)
- `&idtp`: Address of IDT pointer structure (passed to `idt_load()`)

#### Side Effects
- IDT configured with 4 interrupt handlers
- CPU can handle interrupts
- Exception handlers ready
- Hardware interrupt handlers ready

#### Connections
- **Uses**: `idt_set_gate()`, `idt_load()`, ISR handlers (isr.S)
- **Used By**: `kernel_entry()`
- **Enables**: Interrupt handling, timer interrupts, keyboard interrupts

---

[CONTINUING... This document will be EXTREMELY long. I'll continue with all remaining steps...]
