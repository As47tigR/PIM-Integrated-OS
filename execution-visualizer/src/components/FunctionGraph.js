import React, { useMemo, useEffect } from 'react';
import ReactFlow, {
  useNodesState,
  useEdgesState,
  Position,
} from 'react-flow-renderer';
import { buildRegistry, callNameFromString } from '../utils/functionRegistry';
import './FunctionGraph.css';

const NODE_HEIGHT = 56;
const NODE_WIDTH = 200;
const H_SPACING = 80;
const V_SPACING = 40;
const MAX_DEPTH = 3;

function FunctionNode({ data, selected }) {
  return (
    <div className={`function-graph-node ${selected ? 'selected' : ''}`}>
      <div className="fn-name" title={data.signature || data.title || data.name}>
        {data.title || data.name}
      </div>
      {data.file && (
        <div className="fn-meta">
          <span className="fn-file">{data.file}</span>
          {data.line != null && <span className="fn-line">:{data.line}</span>}
        </div>
      )}
      {data.detail && (
        <div className="fn-detail">
          {data.detail}
        </div>
      )}
      {data.role && (
        <div className="fn-role" title={data.role}>
          {data.role}
        </div>
      )}
    </div>
  );
}

const nodeTypes = { functionNode: FunctionNode };

function collectCallsForFunction(name, executionData, registry) {
  const calls = [];

  // From kernelInit blocks with this name
  (executionData?.kernelInit || []).forEach((block) => {
    if (block.name !== name) return;
    const list = Array.isArray(block.calls) ? block.calls : [];
    list.forEach((call) => {
      const info = registry.getCallInfo
        ? registry.getCallInfo(call, block)
        : null;
      const calleeName =
        info?.name ||
        (typeof call === 'string'
          ? callNameFromString(call)
          : call?.function);
      if (!calleeName) return;
      calls.push({
        name: calleeName,
        info: info || {},
        caller: {
          name: block.name,
          file: block.file,
          line: block.line,
        },
      });
    });
  });

  // From steadyState flows that list this function in their "functions" list
  (executionData?.steadyState || []).forEach((flow) => {
    const hasFn = (flow.functions || []).some((entry) =>
      entry.startsWith(`${name} `) || entry.startsWith(`${name}(`)
    );
    if (!hasFn) return;
    const list = Array.isArray(flow.calls) ? flow.calls : [];
    list.forEach((call) => {
      const info = registry.getCallInfo
        ? registry.getCallInfo(call, flow)
        : null;
      const calleeName =
        info?.name ||
        (typeof call === 'string'
          ? callNameFromString(call)
          : call?.function);
      if (!calleeName) return;
      calls.push({
        name: calleeName,
        info: info || {},
        caller: {
          name,
          file: flow.file,
          line: flow.line,
        },
      });
    });
  });

  return calls;
}

// Find the most detailed execution steps available for a function name,
// searching across all blocks and nested call details.
function findExecutionForFunction(rootName, executionData) {
  if (!rootName || !executionData) return null;

  // 1) Direct kernelInit block with matching name + execution
  const direct = (executionData.kernelInit || []).find(
    (b) => b.name === rootName && Array.isArray(b.execution) && b.execution.length
  );
  if (direct) {
    return {
      file: direct.file,
      execution: direct.execution,
    };
  }

  // 2) Nested completeDetails for callees inside kernelInit blocks
  for (const block of executionData.kernelInit || []) {
    const rawCalls = block.calls;
    const callsArray = Array.isArray(rawCalls)
      ? rawCalls
      : rawCalls && typeof rawCalls === 'object'
      ? [
          ...(Array.isArray(rawCalls.direct) ? rawCalls.direct : []),
          ...(Array.isArray(rawCalls.indirect) ? rawCalls.indirect : []),
          ...(Array.isArray(rawCalls.chain) ? rawCalls.chain : []),
        ]
      : [];

    for (const call of callsArray) {
      if (call && call.function === rootName && call.completeDetails) {
        const cd = call.completeDetails;
        if (Array.isArray(cd.execution) && cd.execution.length) {
          return {
            file: cd.file || call.file || block.file,
            execution: cd.execution,
          };
        }
      }
    }
  }

  // 3) Steady-state flows: use narrative execution if the function is part of the flow
  for (const flow of executionData.steadyState || []) {
    const hasFn = (flow.functions || []).some(
      (entry) =>
        entry.startsWith(`${rootName} `) || entry.startsWith(`${rootName}(`)
    );
    if (hasFn && Array.isArray(flow.execution) && flow.execution.length) {
      return {
        file: null,
        execution: flow.execution,
      };
    }
  }

  return null;
}

function buildFunctionGraph(rootName, executionData) {
  if (!rootName || !executionData) {
    return { nodes: [], edges: [] };
  }

  const registry = buildRegistry(executionData);

  // 1) Prefer an execution-steps view for this function if we have it.
  const execInfo = findExecutionForFunction(rootName, executionData);

  if (execInfo && Array.isArray(execInfo.execution) && execInfo.execution.length) {
    const nodes = [];
    const edges = [];

    execInfo.execution.forEach((step, idx) => {
      const id = `step_${idx}`;
      const y = idx * (NODE_HEIGHT + V_SPACING);

      let title = `Step ${idx + 1}`;
      let detail = '';
      let line = null;

      if (typeof step === 'string') {
        detail = step;
      } else if (step && typeof step === 'object') {
        line = step.line ?? null;
        if (step.code) {
          detail = step.code;
        }
        if (step.action) {
          detail = detail ? `${detail} — ${step.action}` : step.action;
        }
      }

      nodes.push({
        id,
        type: 'functionNode',
        position: { x: 0, y },
        data: {
          name: rootName,
          title,
          detail,
          file: execInfo.file,
          line,
          depth: 0,
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
      });

      if (idx > 0) {
        edges.push({
          id: `e_${idx - 1}_${idx}`,
          source: `step_${idx - 1}`,
          target: id,
          type: 'smoothstep',
        });
      }
    });

    return { nodes, edges };
  }

  // 2) Fallback: call-graph view if we have no execution steps.
  const nodes = [];
  const edges = [];
  const expandedNames = new Set();

  function addNode(name, depth, parentIndex, infoOverride) {
    if (!name) return null;
    const fromRegistry = registry.byName.get(name) || {};
    const info = infoOverride || fromRegistry;
    const indexAtDepth = nodes.filter((n) => n.data.depth === depth).length;
    const x = depth * (NODE_WIDTH + H_SPACING);
    const y = indexAtDepth * (NODE_HEIGHT + V_SPACING);
    const id = `${name}_${depth}_${indexAtDepth}_${parentIndex ?? 'root'}`;
    nodes.push({
      id,
      type: 'functionNode',
      position: { x, y },
      data: {
        name,
        file: info.file,
        line: info.line,
        signature: info.signature,
        role: info.role,
        depth,
      },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    });

    if (parentIndex != null) {
      const parentId = nodes[parentIndex].id;
      edges.push({
        id: `e_${parentId}_${id}`,
        source: parentId,
        target: id,
        type: 'smoothstep',
      });
    }

    const thisIndex = nodes.findIndex((n) => n.id === id);
    return thisIndex;
  }

  function expand(name, depth, parentIndex) {
    if (depth > MAX_DEPTH) return;
    const thisIndex = addNode(name, depth, parentIndex);
    if (thisIndex == null) return;

    if (expandedNames.has(name)) return;
    expandedNames.add(name);

    const calls = collectCallsForFunction(name, executionData, registry);
    calls.forEach((c) => {
      expand(c.name, depth + 1, thisIndex);
    });
  }

  expand(rootName, 0, null);
  return { nodes, edges };
}

const FunctionGraph = ({ rootName, executionData, onSelectFunction }) => {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildFunctionGraph(rootName, executionData),
    [rootName, executionData]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const handleNodeClick = (_, node) => {
    const name = node?.data?.name;
    if (!name) return;
    const data = node.data;
    onSelectFunction?.({
      name,
      file: data.file,
      line: data.line,
      signature: data.signature,
    });
  };

  if (!rootName) {
    return (
      <div className="function-graph-empty">
        <p>Select a function to open its graph.</p>
      </div>
    );
  }

  return (
    <div className="function-graph">
      <div className="function-graph-toolbar">
        <span className="function-graph-title">
          Call graph for <code>{rootName}</code>
        </span>
        <span className="function-graph-hint">
          Click nodes to focus that function • Depth up to {MAX_DEPTH} levels
        </span>
      </div>
      <div className="function-graph-viewport">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={handleNodeClick}
          nodeTypes={nodeTypes}
          fitView
        />
      </div>
    </div>
  );
};

export default FunctionGraph;

