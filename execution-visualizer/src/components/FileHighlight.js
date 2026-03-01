import React from 'react';
import './FileHighlight.css';

/**
 * Shows current file and list of functions in that file; clicking one selects it.
 */
const FileHighlight = ({ currentFile, functionsInFile, onSelectFunction }) => {
  if (!currentFile) return null;

  const list = functionsInFile || [];

  return (
    <div className="file-highlight">
      <div className="file-highlight-label">File</div>
      <div className="file-highlight-path" title={currentFile}>
        <code>{currentFile}</code>
      </div>
      {list.length > 0 && (
        <>
          <div className="file-highlight-funcs-label">Functions in this file</div>
          <ul className="file-highlight-funcs">
            {list.map((f, idx) => (
              <li key={idx}>
                <button
                  type="button"
                  className="file-func-btn"
                  onClick={() => onSelectFunction?.(f)}
                >
                  <code>{f.name}</code>
                  {f.line != null && <span className="file-func-line">:{f.line}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default FileHighlight;
