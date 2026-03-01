import React, { useState, useMemo } from 'react';
import { buildRegistry } from '../utils/functionRegistry';
import CallTree from './CallTree';
import SteadyStateFlow from './SteadyStateFlow';
import './ExecutionFlow.css';

const ExecutionFlow = ({ data, onNodeSelect, selectedNode }) => {
  const registry = useMemo(() => (data ? buildRegistry(data) : null), [data]);
  const [expandedSections, setExpandedSections] = useState({
    boot: true,
    init: true,
    steady: false
  });

  const handleSelectCall = (callInfo) => {
    if (!onNodeSelect || !callInfo?.name) return;
    const fromRegistry = registry?.byName?.get(callInfo.name);
    onNodeSelect({
      name: callInfo.name,
      file: callInfo.file || fromRegistry?.file,
      line: callInfo.line ?? fromRegistry?.line,
      purpose: callInfo.purpose || fromRegistry?.purpose,
      signature: callInfo.signature || fromRegistry?.signature,
    });
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const renderExecutionBlock = (block, depth = 0) => {
    const isSelected = selectedNode?.step === block.step || selectedNode?.name === block.name;
    const blockId = block.step || block.id || block.name;
    
    return (
      <div 
        key={blockId}
        className={`execution-block depth-${depth} ${isSelected ? 'selected' : ''}`}
        onClick={() => onNodeSelect(block)}
        style={{ marginLeft: `${depth * 30}px` }}
      >
        <div className="block-header">
          {block.step && <span className="block-step">Step {block.step}</span>}
          <span className="block-type">{block.type || 'function'}</span>
          <span className="block-name">{block.name}</span>
          {block.file && (
            <span className="block-file">{block.file}:{block.line}</span>
          )}
        </div>
        
        {block.purpose && (
          <div className="block-purpose">{block.purpose}</div>
        )}
        
        {block.description && (
          <div className="block-description">{block.description}</div>
        )}
        
        {block.signature && (
          <div className="block-signature">
            <code>{block.signature}</code>
          </div>
        )}
        
        {block.calledFrom && (
          <div className="block-called-from">
            <strong>Called from:</strong> {block.calledFrom.file}:{block.calledFrom.line}
            {block.calledFrom.function && ` (${block.calledFrom.function})`}
          </div>
        )}
        
        {Array.isArray(block.execution) && block.execution.length > 0 && (
          <div className="block-execution">
            <div className="execution-label">Execution Steps:</div>
            <ol className="execution-steps">
              {block.execution.map((step, idx) => (
                <li key={idx}>
                  {typeof step === 'string' ? step : (
                    <div>
                      {step.line && <span className="step-line">Line {step.line}: </span>}
                      {step.code && <code className="step-code">{step.code}</code>}
                      {step.action && <span className="step-action"> - {step.action}</span>}
                      {step.loop && <span className="step-loop"> ({step.loop})</span>}
                      {step.calls && <span className="step-calls"> → calls {step.calls}</span>}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
        
        {block.calls && Array.isArray(block.calls) && block.calls.length > 0 && (
          <div className="block-calls">
            <div className="calls-label">Function Calls (click a row to open that function)</div>
            <CallTree
              calls={block.calls}
              callerBlock={block}
              getCallInfo={registry?.getCallInfo}
              onSelectCall={handleSelectCall}
            />
          </div>
        )}
        
        {block.pointers && block.pointers.length > 0 && (
          <div className="block-pointers">
            <div className="pointers-label">Pointers:</div>
            {block.pointers.map((ptr, idx) => (
              <div key={idx} className="pointer-info">
                <code>{ptr.name}</code> ({ptr.type})
                <div className="pointer-details">
                  {ptr.why_pointer && <div><strong>Why pointer:</strong> {ptr.why_pointer}</div>}
                  {ptr.points_to && <div><strong>Points to:</strong> {ptr.points_to}</div>}
                  {ptr.location && <div><strong>Location:</strong> {ptr.location}</div>}
                  {ptr.lifetime && <div><strong>Lifetime:</strong> {ptr.lifetime}</div>}
                  {ptr.ownership && <div><strong>Ownership:</strong> {ptr.ownership}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {block.memoryOperations && block.memoryOperations.length > 0 && (
          <div className="block-memory">
            <div className="memory-label">Memory Operations:</div>
            {block.memoryOperations.map((op, idx) => (
              <div key={idx} className="memory-op">
                <strong>{op.type}</strong>
                {op.address && <div>Address: <code>{op.address}</code></div>}
                {op.size && <div>Size: {op.size}</div>}
                {op.operations && <div>Operations: {op.operations}</div>}
                {op.description && <div>{op.description}</div>}
              </div>
            ))}
          </div>
        )}
        
        {block.connections && (
          <div className="block-connections">
            <div className="connections-label">Connections:</div>
            {block.connections.uses && (
              <div><strong>Uses:</strong> {block.connections.uses.join(', ')}</div>
            )}
            {block.connections.usedBy && (
              <div><strong>Used by:</strong> {block.connections.usedBy.join(', ')}</div>
            )}
            {block.connections.affects && (
              <div><strong>Affects:</strong> {block.connections.affects.join(', ')}</div>
            )}
            {block.connections.enables && (
              <div><strong>Enables:</strong> {block.connections.enables.join(', ')}</div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="execution-flow">
      <h2>Execution Flow - From Boot to Steady State</h2>
      
      {/* Boot Sequence */}
      <section className="flow-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('boot')}
        >
          <span className="section-toggle">
            {expandedSections.boot ? '▼' : '▶'}
          </span>
          <h3>Boot Sequence</h3>
          <span className="section-count">
            {data.bootSequence?.length || 0} steps
          </span>
        </div>
        
        {expandedSections.boot && (
          <div className="section-content">
            {data.bootSequence?.map(block => renderExecutionBlock(block))}
          </div>
        )}
      </section>

      {/* Kernel Initialization */}
      <section className="flow-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('init')}
        >
          <span className="section-toggle">
            {expandedSections.init ? '▼' : '▶'}
          </span>
          <h3>Kernel Initialization</h3>
          <span className="section-count">
            {data.kernelInit?.length || 0} steps
          </span>
        </div>
        
        {expandedSections.init && (
          <div className="section-content">
            {data.kernelInit?.map((block, idx) => renderExecutionBlock(block, 0))}
          </div>
        )}
      </section>

      {/* Steady State */}
      <section className="flow-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('steady')}
        >
          <span className="section-toggle">
            {expandedSections.steady ? '▼' : '▶'}
          </span>
          <h3>Steady State Execution</h3>
          <span className="section-count">
            {data.steadyState?.length || 0} steps
          </span>
        </div>
        
        {expandedSections.steady && (
          <div className="section-content steady-state-section">
            {data.steadyState?.map((flow, idx) => (
              <SteadyStateFlow
                key={idx}
                flow={flow}
                registry={registry}
                onSelectRef={(ref) => ref && onNodeSelect?.({ name: ref.name, file: ref.file, line: ref.line })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ExecutionFlow;
