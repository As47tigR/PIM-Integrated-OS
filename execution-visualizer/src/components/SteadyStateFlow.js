import React, { useState } from 'react';
import './SteadyStateFlow.css';

/** Parse "name (file:line)" or "name (file)" from a step string */
function parseStepRef(text) {
  if (typeof text !== 'string') return null;
  const match = text.match(/([a-zA-Z0-9_]+)\s*\(([^)]+)\)/);
  if (!match) return null;
  const name = match[1];
  const loc = match[2];
  const fileLine = loc.match(/^(.+):(\d+)$/);
  return {
    name,
    file: fileLine ? fileLine[1] : loc,
    line: fileLine ? parseInt(fileLine[2], 10) : null,
    fullMatch: match[0],
  };
}

/** Render one execution step: make "name (file:line)" clickable if parseable */
function StepLine({ step, onSelectRef }) {
  if (typeof step === 'string') {
    const ref = parseStepRef(step);
    if (ref && onSelectRef) {
      const before = step.substring(0, step.indexOf(ref.fullMatch));
      const after = step.substring(step.indexOf(ref.fullMatch) + ref.fullMatch.length);
      return (
        <>
          {before}
          <button
            type="button"
            className="step-ref-btn"
            onClick={() => onSelectRef({ name: ref.name, file: ref.file, line: ref.line })}
            title={`${ref.file}${ref.line != null ? `:${ref.line}` : ''}`}
          >
            {ref.fullMatch}
          </button>
          {after}
        </>
      );
    }
    return step;
  }
  return (
    <>
      {step.line != null && <span className="step-line">Line {step.line}: </span>}
      {step.code && <code className="step-code">{step.code}</code>}
      {step.action && <span> — {step.action}</span>}
    </>
  );
}

/** Previous steps config per flow name */
const TRIGGERED_BY = {
  'Timer Interrupt Flow': {
    afterSteps: [15, 16],
    afterLabels: ['lapic_timer_init(32, 100)', 'sti (interrupts enabled)'],
    trigger: 'LAPIC timer counter reaches 0 → CPU receives interrupt vector 32.',
  },
  'Keyboard Interrupt Flow': {
    afterSteps: [4, 8, 16],
    afterLabels: ['ioapic_init (IRQ1 enabled)', 'keyboard_init', 'sti'],
    trigger: 'Key press → keyboard controller → IOAPIC IRQ1 → vector 33.',
  },
  'Thread Execution Flow': {
    afterSteps: [9, 10, 11, 12, 13, 14],
    afterLabels: ['stack_init', 'scheduler_init', 'thread_create (keyboard)', 'thread_create (terminal)', 'scheduler_add', 'enable_scheduling'],
    trigger: 'Scheduler picks a thread; thread runs until yield or timer tick.',
  },
};

const SteadyStateFlow = ({ flow, registry, onSelectRef }) => {
  const [expanded, setExpanded] = useState(true);
  const triggeredBy = TRIGGERED_BY[flow.name];
  const execution = Array.isArray(flow.execution) ? flow.execution : [];

  return (
    <div className="steady-state-flow">
      <div
        className="steady-state-flow-header"
        onClick={() => setExpanded((e) => !e)}
      >
        <span className="steady-state-toggle">{expanded ? '▼' : '▶'}</span>
        <h4 className="steady-state-title">{flow.name}</h4>
      </div>
      {flow.description && (
        <p className="steady-state-desc">{flow.description}</p>
      )}
      {triggeredBy && (
        <div className="steady-state-triggered">
          <div className="steady-state-triggered-label">Triggered by (previous steps)</div>
          <ul className="steady-state-triggered-steps">
            {triggeredBy.afterSteps.map((s, i) => (
              <li key={i}>
                Step {s}: {triggeredBy.afterLabels[i]}
              </li>
            ))}
          </ul>
          <div className="steady-state-triggered-how">{triggeredBy.trigger}</div>
        </div>
      )}
      {expanded && execution.length > 0 && (
        <div className="steady-state-execution">
          <div className="steady-state-execution-label">Execution (click a function to see location)</div>
          <ol className="steady-state-execution-list">
            {execution.map((step, idx) => (
              <li key={idx} className="steady-state-step">
                <StepLine step={step} onSelectRef={onSelectRef} />
              </li>
            ))}
          </ol>
        </div>
      )}
      {expanded && flow.functions && flow.functions.length > 0 && (
        <div className="steady-state-funcs">
          <div className="steady-state-funcs-label">Functions in this flow</div>
          <div className="steady-state-funcs-list">
            {flow.functions.map((f, idx) => {
              const ref = parseStepRef(f);
              if (ref && onSelectRef) {
                return (
                  <button
                    key={idx}
                    type="button"
                    className="steady-func-chip"
                    onClick={() => onSelectRef({ name: ref.name, file: ref.file, line: ref.line })}
                  >
                    {ref.name} <span className="steady-func-loc">({ref.file}{ref.line != null ? `:${ref.line}` : ''})</span>
                  </button>
                );
              }
              return <span key={idx} className="steady-func-chip static">{f}</span>;
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SteadyStateFlow;
