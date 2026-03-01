import React from 'react';
import './PointerAnalysis.css';

const PointerAnalysis = ({ data, selectedNode }) => {
  // Extract all pointers from the data
  const allPointers = [];
  
  // Collect pointers from boot sequence
  data.bootSequence?.forEach(block => {
    if (block.pointers) {
      block.pointers.forEach(ptr => {
        allPointers.push({ ...ptr, source: block.name, file: block.file });
      });
    }
  });
  
  // Collect pointers from kernel init
  data.kernelInit?.forEach(block => {
    if (block.pointers) {
      block.pointers.forEach(ptr => {
        allPointers.push({ ...ptr, source: block.name, file: block.file });
      });
    }
  });
  
  // Collect pointers from functions
  Object.values(data.functions || {}).forEach(func => {
    if (func.parameters) {
      func.parameters.forEach(param => {
        if (param.is_pointer) {
          allPointers.push({ ...param, source: func.signature, type: 'parameter' });
        }
      });
    }
    if (func.return?.is_pointer) {
      allPointers.push({ ...func.return, source: func.signature, type: 'return' });
    }
    if (func.locals) {
      func.locals.forEach(local => {
        if (local.is_pointer) {
          allPointers.push({ ...local, source: func.signature, type: 'local' });
        }
      });
    }
  });

  return (
    <div className="pointer-analysis-view">
      <h2>Pointer Analysis</h2>
      <p className="intro">
        Complete analysis of all pointers in the execution flow, including
        why they're used, what they point to, memory location, ownership, and lifetime.
      </p>
      
      <div className="pointer-stats">
        <div className="stat">
          <span className="stat-value">{allPointers.length}</span>
          <span className="stat-label">Total Pointers</span>
        </div>
      </div>
      
      <div className="pointers-list">
        {allPointers.map((ptr, idx) => (
          <div key={idx} className="pointer-card">
            <div className="pointer-header">
              <code className="pointer-name">{ptr.name}</code>
              <span className="pointer-type-badge">{ptr.type || 'variable'}</span>
            </div>
            
            <div className="pointer-source">
              <strong>Source:</strong> {ptr.source}
              {ptr.file && <span className="source-file"> ({ptr.file})</span>}
            </div>
            
            <div className="pointer-details-grid">
              <div className="detail-cell">
                <div className="detail-title">Type</div>
                <div className="detail-content">{ptr.type || 'N/A'}</div>
              </div>
              
              <div className="detail-cell">
                <div className="detail-title">Points To</div>
                <div className="detail-content">{ptr.points_to}</div>
              </div>
              
              <div className="detail-cell">
                <div className="detail-title">Why Pointer</div>
                <div className="detail-content">{ptr.why_pointer}</div>
              </div>
              
              <div className="detail-cell">
                <div className="detail-title">Memory Location</div>
                <div className="detail-content">{ptr.location || 'N/A'}</div>
              </div>
              
              <div className="detail-cell">
                <div className="detail-title">Lifetime</div>
                <div className="detail-content">{ptr.lifetime}</div>
              </div>
              
              <div className="detail-cell">
                <div className="detail-title">Ownership</div>
                <div className="detail-content">{ptr.ownership}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {allPointers.length === 0 && (
        <div className="no-pointers">
          No pointer information available. The execution flow data may need to be updated.
        </div>
      )}
    </div>
  );
};

export default PointerAnalysis;
