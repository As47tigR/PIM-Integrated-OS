import React, { useState, useEffect } from 'react';
import ExecutionFlow from './components/ExecutionFlow';
import ExecutionFlowDiagram from './components/ExecutionFlowDiagram';
import CodeUnderstandingProblems from './components/CodeUnderstandingProblems';
import FunctionDetails from './components/FunctionDetails';
import PointerAnalysis from './components/PointerAnalysis';
import MemoryView from './components/MemoryView';
import FunctionGraph from './components/FunctionGraph';
import './App.css';

function App() {
  const [selectedNode, setSelectedNode] = useState(null);
  const [viewMode, setViewMode] = useState('flow'); // 'flow', 'pointers', 'memory'
  const [flowSubMode, setFlowSubMode] = useState('diagram'); // 'diagram' | 'list' | 'function-graph'
  const [problemsDismissed, setProblemsDismissed] = useState(false);
  const [executionData, setExecutionData] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(400); // px
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [functionTabs, setFunctionTabs] = useState([]); // { id, name }
  const [activeFunctionTabId, setActiveFunctionTabId] = useState(null);

  useEffect(() => {
    function handleMouseMove(e) {
      if (!isResizingSidebar) return;
      // Sidebar is on the right; width = viewport width - mouse X, clamped
      const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
      const proposed = viewportWidth - e.clientX;
      const min = 260;
      const max = Math.max(360, Math.floor(viewportWidth * 0.7));
      const clamped = Math.min(Math.max(proposed, min), max);
      setSidebarWidth(clamped);
    }

    function handleMouseUp() {
      if (isResizingSidebar) {
        setIsResizingSidebar(false);
      }
    }

    if (isResizingSidebar) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingSidebar]);

  const handleSelectNode = (node) => {
    setSelectedNode(node);
    if (node?.name) {
      setFunctionTabs((prev) => {
        if (prev.some((t) => t.id === node.name)) return prev;
        return [...prev, { id: node.name, name: node.name }];
      });
      setActiveFunctionTabId(node.name);
      setFlowSubMode('function-graph');
    }
  };

  const handleOpenFunctionTab = (id) => {
    setActiveFunctionTabId(id);
    setFlowSubMode('function-graph');
  };

  const handleCloseFunctionTab = (id) => {
    setFunctionTabs((prev) => prev.filter((t) => t.id !== id));
    setActiveFunctionTabId((current) => {
      if (current !== id) return current;
      const remaining = functionTabs.filter((t) => t.id !== id);
      return remaining.length ? remaining[remaining.length - 1].id : null;
    });
    if (functionTabs.length <= 1) {
      setFlowSubMode((mode) => (mode === 'function-graph' ? 'diagram' : mode));
    }
  };

  useEffect(() => {
    // Load execution flow data
    fetch('/execution-flow-data.json')
      .then(res => res.json())
      .then(data => setExecutionData(data))
      .catch(err => {
        console.error('Failed to load execution data:', err);
        // Fallback to empty data structure
        setExecutionData({
          bootSequence: [],
          kernelInit: [],
          steadyState: [],
          functions: {},
          structs: {},
          pointers: {},
          memoryRegions: {}
        });
      });
  }, []);

  if (!executionData) {
    return (
      <div className="app-loading">
        <div className="loading-spinner"></div>
        <p>Loading execution flow data...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>ASX OS - Execution Flow Visualizer</h1>
        <nav className="view-mode-nav">
          <button 
            className={viewMode === 'flow' ? 'active' : ''}
            onClick={() => setViewMode('flow')}
          >
            Execution Flow
          </button>
          <button 
            className={viewMode === 'pointers' ? 'active' : ''}
            onClick={() => setViewMode('pointers')}
          >
            Pointer Analysis
          </button>
          <button 
            className={viewMode === 'memory' ? 'active' : ''}
            onClick={() => setViewMode('memory')}
          >
            Memory View
          </button>
        </nav>
      </header>

      <div className="app-content">
        <div className="main-panel">
          {viewMode === 'flow' && (
            <>
              {!problemsDismissed && (
                <CodeUnderstandingProblems onDismiss={() => setProblemsDismissed(true)} />
              )}
              <div className="flow-mode-tabs">
                <button
                  className={flowSubMode === 'diagram' ? 'active' : ''}
                  onClick={() => setFlowSubMode('diagram')}
                >
                  Diagram
                </button>
                <button
                  className={flowSubMode === 'list' ? 'active' : ''}
                  onClick={() => setFlowSubMode('list')}
                >
                  List
                </button>
                <button
                  className={flowSubMode === 'function-graph' ? 'active' : ''}
                  onClick={() => setFlowSubMode('function-graph')}
                  disabled={functionTabs.length === 0}
                >
                  Function graph
                </button>
              </div>
              {functionTabs.length > 0 && (
                <div className="function-graph-tabs">
                  {functionTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`function-graph-tab ${
                        activeFunctionTabId === tab.id ? 'active' : ''
                      }`}
                      onClick={() => handleOpenFunctionTab(tab.id)}
                    >
                      <span className="tab-label">{tab.name}</span>
                      <span
                        className="tab-close"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCloseFunctionTab(tab.id);
                        }}
                      >
                        ×
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {flowSubMode === 'diagram' && (
                <ExecutionFlowDiagram
                  data={executionData}
                  onNodeSelect={handleSelectNode}
                  selectedNode={selectedNode}
                />
              )}
              {flowSubMode === 'list' && (
                <ExecutionFlow
                  data={executionData}
                  onNodeSelect={handleSelectNode}
                  selectedNode={selectedNode}
                />
              )}
              {flowSubMode === 'function-graph' && (
                <FunctionGraph
                  rootName={activeFunctionTabId}
                  executionData={executionData}
                  onSelectFunction={handleSelectNode}
                />
              )}
            </>
          )}
          {viewMode === 'pointers' && (
            <PointerAnalysis 
              data={executionData}
              selectedNode={selectedNode}
            />
          )}
          {viewMode === 'memory' && (
            <MemoryView 
              data={executionData}
              selectedNode={selectedNode}
            />
          )}
        </div>

        <div
          className={`sidebar-resizer ${isResizingSidebar ? 'dragging' : ''}`}
          onMouseDown={() => setIsResizingSidebar(true)}
        />

        <div className="sidebar" style={{ width: `${sidebarWidth}px` }}>
          {selectedNode && (
            <FunctionDetails
              node={selectedNode}
              functionData={executionData.functions?.[selectedNode.id] || selectedNode}
              executionData={executionData}
              onNodeSelect={handleSelectNode}
            />
          )}
          {!selectedNode && (
            <div className="sidebar-placeholder">
              <p>Select a function or execution step to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
