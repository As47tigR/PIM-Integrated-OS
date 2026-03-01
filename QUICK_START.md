# Quick Start Guide - ASX OS Execution Flow Visualizer

## What You Have

1. **Execution Flow Analyzer** (`execution-flow-analyzer.js`)
   - Extracts execution flow data from the codebase
   - Generates `execution-flow-data.json`

2. **React Visualizer** (`execution-visualizer/`)
   - Interactive web application
   - Three views: Execution Flow, Pointer Analysis, Memory View

3. **Documentation** (`EXECUTION_FLOW_GUIDE.md`)
   - Complete execution-driven walkthrough
   - Pointer and memory analysis
   - Function-level details

## Getting Started

### Step 1: Install Dependencies

```bash
cd execution-visualizer
npm install
```

### Step 2: Start the Visualizer

```bash
npm start
```

The app will open at `http://localhost:3000`

### Step 3: Explore

1. **Execution Flow View** (default):
   - Click on any execution block to see details
   - Expand/collapse sections
   - View execution steps, local variables, and pointers

2. **Pointer Analysis View**:
   - See all pointers in the codebase
   - Understand why pointers are used
   - View memory locations, lifetimes, and ownership

3. **Memory View**:
   - Visualize memory layout
   - See where code, data, and stacks are located
   - Understand memory regions and their lifetimes

## Regenerating Data

If you modify the codebase and want to update the visualization:

```bash
# From project root
node execution-flow-analyzer.js
cp execution-flow-data.json execution-visualizer/public/
```

Then restart the React app.

## Understanding the Execution Flow

The execution flow follows this sequence:

1. **Boot Sequence**:
   - BIOS loads MBR → Stage 1 bootloader
   - Stage 1 loads Stage 2 → Stage 2 loader
   - Stage 2 switches to long mode → Kernel entry

2. **Kernel Initialization**:
   - Setup IDT, APIC, IOAPIC
   - Initialize stack allocator, scheduler
   - Create initial threads (keyboard, terminal)
   - Enable scheduling and timer

3. **Steady State**:
   - Timer interrupts trigger scheduling
   - Threads execute and yield
   - Context switches occur
   - Commands execute in separate threads

## Key Features

- **Execution-Driven**: Follows actual code execution, not conceptual overview
- **Pointer Analysis**: Every pointer explained with why, what, where, ownership
- **Memory Layout**: Complete memory map with addresses and lifetimes
- **Function Details**: Parameters, return values, locals, memory operations
- **Interactive**: Click to explore, expand to see details

## Next Steps

1. Read `EXECUTION_FLOW_GUIDE.md` for detailed explanations
2. Explore the visualizer interactively
3. Modify `execution-flow-analyzer.js` to add more details
4. Extend the React components for additional views

## Troubleshooting

**npm install fails**:
- Make sure you have Node.js 14+ installed
- Try `npm cache clean --force` then retry

**Visualizer shows "Loading..." forever**:
- Check that `execution-flow-data.json` exists in `public/`
- Check browser console for errors
- Verify JSON is valid: `cat public/execution-flow-data.json | jq .`

**No data shown**:
- Regenerate the JSON file
- Check that the JSON structure matches what components expect

## Architecture

```
execution-flow-analyzer.js  →  execution-flow-data.json
                                      ↓
                            execution-visualizer/
                                      ↓
                            React App (3 views)
                                      ↓
                            Interactive Visualization
```

Enjoy exploring the ASX OS execution flow!
