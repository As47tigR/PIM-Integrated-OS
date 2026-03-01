import React, { useState } from 'react';
import './CodeUnderstandingProblems.css';

const PROBLEMS = [
  {
    id: 'cognitive-overload',
    title: 'Cognitive overload',
    description: 'Too much code at once. Hard to see the forest for the trees.',
    howWeHelp: 'Execution diagram shows one path at a time; step-by-step flow with "next" edges.',
  },
  {
    id: 'lost-context',
    title: 'Lost context',
    description: 'Drilling into a function, you lose where you are in the overall flow.',
    howWeHelp: 'Breadcrumb and "Called from" on every node; selection highlights callers and callees.',
  },
  {
    id: 'hidden-connections',
    title: 'Hidden connections',
    description: 'Call graphs, data flow, and shared state are not visible in plain code.',
    howWeHelp: 'Explicit edges (calls, next step); connections panel (uses / used by / affects).',
  },
  {
    id: 'no-where-am-i',
    title: 'No "where am I?"',
    description: 'Navigation does not show position in execution order.',
    howWeHelp: 'Numbered steps; diagram ordered top-to-bottom; sequential edges.',
  },
  {
    id: 'static-vs-dynamic',
    title: 'Static vs dynamic',
    description: 'Code structure and actual execution order can differ (e.g. callbacks, interrupts).',
    howWeHelp: 'Flow reflects real execution order; steady-state flows for interrupts and threads.',
  },
  {
    id: 'abstraction-gaps',
    title: 'Abstraction gaps',
    description: 'Jumping from kernel_entry to vga_entry loses the chain.',
    howWeHelp: 'Expandable "calls" per step; click callee to see its details without losing the chain.',
  },
  {
    id: 'disconnected-views',
    title: 'Disconnected views',
    description: 'Flow, function details, and pointers live in separate places.',
    howWeHelp: 'One selection: diagram + sidebar show same node (details, pointers, memory).',
  },
  {
    id: 'scale',
    title: 'Scale',
    description: 'Hard to zoom from one line to the whole system.',
    howWeHelp: 'Diagram zoom/pan; collapse to "steps only" or expand to see callees.',
  },
];

const CodeUnderstandingProblems = ({ onDismiss }) => {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (dismissed) return null;

  return (
    <div className={`code-understanding-problems ${expanded ? 'expanded' : ''}`}>
      <div
        className="problems-header"
        onClick={() => setExpanded(!expanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <span className="problems-title">
          Major problems in big-project code understanding
        </span>
        <span className="problems-toggle">{expanded ? '▼' : '▶'}</span>
        <button
          type="button"
          className="problems-dismiss"
          onClick={(e) => { e.stopPropagation(); handleDismiss(); }}
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      {expanded && (
        <div className="problems-list">
          {PROBLEMS.map((p) => (
            <div key={p.id} className="problem-card">
              <h4>{p.title}</h4>
              <p className="problem-desc">{p.description}</p>
              <p className="problem-help">
                <strong>How this visualizer helps:</strong> {p.howWeHelp}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CodeUnderstandingProblems;
