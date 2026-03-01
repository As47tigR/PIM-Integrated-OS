import React, { useMemo } from 'react';
import { buildRegistry } from '../utils/functionRegistry';
import { DETAILED_PURPOSES } from '../data/detailedPurposes';
import CallTree from './CallTree';
import FileHighlight from './FileHighlight';
import SteadyStateFlow from './SteadyStateFlow';
import './FunctionDetails.css';

function getDetailedPurpose(name) {
  if (!name) return null;
  const baseName = String(name).replace(/\s*\([^)]*\)\s*$/, '').trim();
  return DETAILED_PURPOSES[baseName] || DETAILED_PURPOSES[name] || null;
}

const FunctionDetails = ({ node, functionData, executionData, onNodeSelect }) => {
  const registry = useMemo(() => (executionData ? buildRegistry(executionData) : null), [executionData]);

  if (!node && !functionData) {
    return null;
  }

  const func = functionData || {};
  const block = node && (node.signature || node.purpose || node.execution) ? node : null;
  const data = block || func;

  const currentFile = node?.file || data?.file;
  const functionsInFile = currentFile && registry?.byFile?.get(currentFile) ? registry.byFile.get(currentFile) : [];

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

  const handleSelectFunctionInFile = (f) => {
    if (!onNodeSelect) return;
    const full = registry?.byName?.get(f.name) || f;
    onNodeSelect({
      name: full.name,
      file: full.file || currentFile,
      line: full.line,
      purpose: full.purpose,
      signature: full.signature,
    });
  };

  return (
    <div className="function-details">
      <h3>Function Details</h3>

      {currentFile && (
        <FileHighlight
          currentFile={currentFile}
          functionsInFile={functionsInFile}
          onSelectFunction={handleSelectFunctionInFile}
        />
      )}
      
      {node && (
        <div className="detail-section">
          <h4>Basic Information</h4>
          <div className="detail-item">
            <span className="detail-label">Name:</span>
            <span className="detail-value">{node.name}</span>
          </div>
          {node.file && (
            <div className="detail-item">
              <span className="detail-label">File:</span>
              <span className="detail-value code">{node.file}</span>
            </div>
          )}
          {node.line && (
            <div className="detail-item">
              <span className="detail-label">Line:</span>
              <span className="detail-value">{node.line}</span>
            </div>
          )}
        </div>
      )}

      {(data.signature || func.signature) && (
        <div className="detail-section">
          <h4>Signature</h4>
          <code className="signature">{data.signature || func.signature}</code>
        </div>
      )}

      {(data.purpose || data.description || getDetailedPurpose(node?.name || data?.name)) && (
        <div className="detail-section purpose-section">
          <h4>Purpose — What this function does and how it does it</h4>
          <div className="purpose-content">
            {getDetailedPurpose(node?.name || data?.name) ? (
              <p className="purpose purpose-detailed">{getDetailedPurpose(node?.name || data?.name)}</p>
            ) : (
              <p className="purpose">{data.purpose || data.description}</p>
            )}
          </div>
        </div>
      )}

      {(data.parameters || func.parameters)?.length > 0 && (
        <div className="detail-section">
          <h4>Parameters</h4>
          {(data.parameters || func.parameters).map((param, idx) => (
            <div key={idx} className="parameter-item">
              <code className="param-name">{param.name}</code>
              <span className="param-type">{param.type}</span>
              {param.is_pointer && (
                <div className="pointer-analysis">
                  <div className="pointer-reason">
                    <strong>Why pointer:</strong> {param.why_pointer}
                  </div>
                  <div className="pointer-target">
                    <strong>Points to:</strong> {param.points_to}
                  </div>
                  <div className="pointer-lifetime">
                    <strong>Lifetime:</strong> {param.lifetime}
                  </div>
                  <div className="pointer-ownership">
                    <strong>Ownership:</strong> {param.ownership}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {(data.returns || data.return || func.return) && (
        <div className="detail-section">
          <h4>Return Value</h4>
          <div className="return-item">
            <code>{(data.returns || data.return || func.return).type}</code>
            {((data.returns || data.return || func.return).is_pointer) && (
              <div className="pointer-analysis">
                <div><strong>Why pointer:</strong> {(data.returns || data.return || func.return).why_pointer}</div>
                <div><strong>Points to:</strong> {(data.returns || data.return || func.return).points_to}</div>
                <div><strong>Lifetime:</strong> {(data.returns || data.return || func.return).lifetime}</div>
                <div><strong>Ownership:</strong> {(data.returns || data.return || func.return).ownership}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {func.locals && func.locals.length > 0 && (
        <div className="detail-section">
          <h4>Local Variables</h4>
          {func.locals.map((local, idx) => (
            <div key={idx} className="local-item">
              <code>{local.name}</code>: <span>{local.type}</span>
              {local.is_pointer && (
                <div className="pointer-analysis">
                  <div><strong>Why pointer:</strong> {local.why_pointer}</div>
                  <div><strong>Points to:</strong> {local.points_to}</div>
                  <div><strong>Lifetime:</strong> {local.lifetime}</div>
                  <div><strong>Ownership:</strong> {local.ownership}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {(() => {
        const calls = data.calls || func.calls;
        if (!calls || (Array.isArray(calls) && calls.length === 0)) return null;
        return (
          <div className="detail-section">
            <h4>Function Calls</h4>
            <p className="call-tree-hint">Click a row to jump to that function.</p>
            <CallTree
              calls={calls}
              callerBlock={block || node}
              getCallInfo={registry?.getCallInfo}
              onSelectCall={handleSelectCall}
            />
          </div>
        );
      })()}

      {(data.calledFrom || func.called_by) && (
        <div className="detail-section">
          <h4>Called From</h4>
          {data.calledFrom ? (
            <div className="called-from">
              <span className="code">{data.calledFrom.file}:{data.calledFrom.line}</span>
              {data.calledFrom.function && <span> ({data.calledFrom.function})</span>}
            </div>
          ) : (
            <ul className="calls-list">
              {(func.called_by || []).map((caller, idx) => (
                <li key={idx} className="code">{caller}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {Array.isArray(data.execution) && data.execution.length > 0 && data.step != null && (
        <div className="detail-section">
          <h4>Execution Steps</h4>
          <ol className="execution-list">
            {data.execution.map((step, idx) => (
              <li key={idx}>
                {typeof step === 'string' ? step : (
                  <>
                    {step.line && <span className="step-line">Line {step.line}: </span>}
                    {step.code && <code className="step-code">{step.code}</code>}
                    {step.action && <span> — {step.action}</span>}
                  </>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {data.connections && (
        <div className="detail-section">
          <h4>Connections</h4>
          <div className="connections-grid">
            {data.connections.uses && (
              <div><strong>Uses:</strong> {Array.isArray(data.connections.uses) ? data.connections.uses.join(', ') : data.connections.uses}</div>
            )}
            {data.connections.usedBy && (
              <div><strong>Used by:</strong> {Array.isArray(data.connections.usedBy) ? data.connections.usedBy.join(', ') : data.connections.usedBy}</div>
            )}
            {data.connections.affects && (
              <div><strong>Affects:</strong> {Array.isArray(data.connections.affects) ? data.connections.affects.join(', ') : data.connections.affects}</div>
            )}
            {data.connections.enables && (
              <div><strong>Enables:</strong> {Array.isArray(data.connections.enables) ? data.connections.enables.join(', ') : data.connections.enables}</div>
            )}
          </div>
        </div>
      )}

      {data.pointers && Array.isArray(data.pointers) && data.pointers.length > 0 && (
        <div className="detail-section">
          <h4>Pointers</h4>
          {data.pointers.map((ptr, idx) => (
            <div key={idx} className="pointer-info">
              <code>{ptr.name}</code> <span className="ptr-type">({ptr.type})</span>
              <div className="pointer-analysis">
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

      {data.memoryOperations && Array.isArray(data.memoryOperations) && data.memoryOperations.length > 0 && (
        <div className="detail-section">
          <h4>Memory Operations</h4>
          {data.memoryOperations.map((op, idx) => (
            <div key={idx} className="memory-op">
              <strong>{op.type}</strong>
              {op.address && <div>Address: <code>{op.address}</code></div>}
              {op.size && <div>Size: {op.size}</div>}
              {op.operations != null && <div>Operations: {op.operations}</div>}
              {op.description && <div>{op.description}</div>}
            </div>
          ))}
        </div>
      )}

      {data.name && Array.isArray(data.execution) && !data.step && (
        <div className="detail-section">
          <SteadyStateFlow
            flow={data}
            registry={registry}
            onSelectRef={(ref) => ref && onNodeSelect?.({ name: ref.name, file: ref.file, line: ref.line })}
          />
        </div>
      )}

      {data.functions && Array.isArray(data.functions) && data.step != null && (
        <div className="detail-section">
          <h4>Functions in this flow</h4>
          <ul className="calls-list">
            {data.functions.map((f, idx) => (
              <li key={idx} className="code">{f}</li>
            ))}
          </ul>
        </div>
      )}

      {func.called_by && func.called_by.length > 0 && !data.calledFrom && (
        <div className="detail-section">
          <h4>Called By</h4>
          <ul className="calls-list">
            {func.called_by.map((caller, idx) => (
              <li key={idx} className="code">{caller}</li>
            ))}
          </ul>
        </div>
      )}

      {func.memory_operations && func.memory_operations.length > 0 && !data.memoryOperations && (
        <div className="detail-section">
          <h4>Memory Operations</h4>
          {func.memory_operations.map((op, idx) => (
            <div key={idx} className="memory-op">
              <div><strong>Operation:</strong> {op.operation}</div>
              <div><strong>Allocates:</strong> {op.allocates}</div>
              <div><strong>Location:</strong> {op.location}</div>
              <div><strong>Returns:</strong> {op.returns}</div>
              <div><strong>Freed by:</strong> {op.freed_by}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FunctionDetails;
