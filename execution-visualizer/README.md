# ASX OS Execution Flow Visualizer

An interactive React-based visualization tool for understanding the complete execution flow of ASX OS, from BIOS boot to steady-state operation.

## Features

- **Execution Flow Diagram**: Visual representation of boot sequence, kernel initialization, and steady-state execution
- **Function Details**: Complete information about each function including parameters, return values, locals, and memory operations
- **Pointer Analysis**: Detailed analysis of all pointers including why they're used, what they point to, memory location, ownership, and lifetime
- **Memory View**: Complete memory layout showing where code, data, and stacks are located

## Installation

```bash
cd execution-visualizer
npm install
```

## Running

```bash
npm start
```

The application will open at `http://localhost:3000`

## Usage

1. **Execution Flow View**: Click on any execution block to see detailed information in the sidebar
2. **Pointer Analysis View**: See all pointers in the codebase with complete analysis
3. **Memory View**: Visualize the memory layout and understand where everything lives

## Data Structure

The execution flow data is stored in `public/execution-flow-data.json` and contains:

- `bootSequence`: Array of execution steps during boot
- `kernelInit`: Array of initialization steps
- `steadyState`: Array of steady-state execution steps
- `functions`: Object mapping function names to detailed information
- `structs`: Struct definitions and field information
- `pointers`: Pointer analysis data
- `memoryRegions`: Memory layout information

## Extending the Data

To add more detailed information, edit `execution-flow-analyzer.js` in the parent directory and regenerate the JSON:

```bash
node execution-flow-analyzer.js
cp execution-flow-data.json execution-visualizer/public/
```

## Architecture

- **React 18**: Modern React with hooks
- **CSS Modules**: Component-scoped styling
- **JSON Data**: Execution flow data loaded from JSON file

## Components

- `App.js`: Main application component with view switching
- `ExecutionFlow.js`: Visual execution flow diagram
- `FunctionDetails.js`: Detailed function information panel
- `PointerAnalysis.js`: Pointer analysis view
- `MemoryView.js`: Memory layout visualization
