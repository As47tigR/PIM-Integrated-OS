import React from 'react';
import './CallTree.css';

/**
 * Interactive tree of function calls: each row shows name, file:line, used-by, role.
 * Clicking a row selects that function (onSelectCall).
 */
const CallTree = ({ calls, callerBlock, getCallInfo, onSelectCall }) => {
  if (!calls || !Array.isArray(calls) || calls.length === 0) return null;

  return (
    <div className="call-tree">
      <div className="call-tree-header">
        <span className="col-name">Function</span>
        <span className="col-location">Location</span>
        <span className="col-role">Role / Needs</span>
      </div>
      <ul className="call-tree-list">
        {calls.map((call, idx) => {
          const info = getCallInfo ? getCallInfo(call, callerBlock) : null;
          const name = info?.name || (typeof call === 'string' ? call.replace(/\(.*$/, '') : call?.function);
          const location = info?.file
            ? (info.line != null ? `${info.file}:${info.line}` : info.file)
            : (call?.file && call?.line ? `${call.file}:${call.line}` : '—');
          const role = info?.role || info?.purpose || '—';
          const usedBy = info?.usedBy || callerBlock?.name;
          const times = info?.times ?? (typeof call === 'string' && call.includes('times') ? call.match(/\d+/)?.[0] : null);

          return (
            <li key={idx} className="call-tree-item">
              <button
                type="button"
                className="call-tree-row"
                onClick={() => onSelectCall?.({ name: info?.name || name, file: info?.file || call?.file, line: info?.line ?? call?.line, purpose: info?.purpose, signature: info?.signature })}
              >
                <span className="col-name">
                  <code className="call-name">{name}</code>
                  {times != null && <span className="call-times"> ×{times}</span>}
                </span>
                <span className="col-location" title={location}>
                  {location}
                </span>
                <span className="col-role" title={role}>
                  {role}
                </span>
              </button>
              {usedBy && (
                <div className="call-used-by">Used by: <code>{usedBy}</code></div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default CallTree;
