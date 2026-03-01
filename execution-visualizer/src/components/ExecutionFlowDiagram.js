import React, { useMemo, useCallback, useEffect } from 'react';
import ReactFlow, {
  useNodesState,
  useEdgesState,
  Position,
} from 'react-flow-renderer';
import 'react-flow-renderer/dist/style.css';
import './ExecutionFlowDiagram.css';

const NODE_HEIGHT = 72;
const SPACING_Y = 28;

function ExecutionNode({ data, selected: isSelected }) {
  const cf = data.calledFrom;
  return (
    <div className={`execution-diagram-node ${isSelected ? 'selected' : ''} ${data.nodeType || 'step'}`}>
      <div className="node-step-badge">Step {data.step}</div>
      <div className="node-name" title={data.signature || data.name}>
        {data.name}
      </div>
      <div className="node-meta">
        {data.file && (
          <span className="node-file">{data.file}</span>
        )}
        {data.line != null && (
          <span className="node-line">:{data.line}</span>
        )}
      </div>
      {cf && (
        <div className="node-called-from">
          ← {cf.function || cf.file}
        </div>
      )}
    </div>
  );
}

const nodeTypes = { execution: ExecutionNode };

function buildGraph(data) {
  const nodes = [];
  const edges = [];
  const kernelInit = data.kernelInit || [];
  const steadyState = data.steadyState || [];

  // Kernel init: one node per step, vertical layout
  kernelInit.forEach((block, idx) => {
    const id = `init_${block.step ?? idx + 1}`;
    nodes.push({
      id,
      type: 'execution',
      position: { x: 40, y: idx * (NODE_HEIGHT + SPACING_Y) },
      data: {
        ...block,
        step: block.step ?? idx + 1,
        nodeType: 'step',
      },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    });
    if (idx > 0) {
      const prevId = `init_${kernelInit[idx - 1].step ?? idx}`;
      edges.push({
        id: `e_${prevId}_${id}`,
        source: prevId,
        target: id,
        type: 'smoothstep',
        animated: false,
        label: 'next',
        labelStyle: { fill: '#888', fontSize: 10 },
        labelBgBorderRadius: 4,
        labelBgPadding: [4, 2],
        labelBgStyle: { fill: '#2a2a2a' },
        data: { edgeType: 'sequence' },
      });
    }
  });

  // Steady state: one node per flow
  const initBottom = kernelInit.length * (NODE_HEIGHT + SPACING_Y);
  steadyState.forEach((block, idx) => {
    const id = `steady_${idx}`;
    nodes.push({
      id,
      type: 'execution',
      position: { x: 40, y: initBottom + 60 + idx * (NODE_HEIGHT + SPACING_Y) },
      data: {
        ...block,
        name: block.name,
        description: block.description,
        step: null,
        nodeType: 'steady',
        _steadyIndex: idx,
      },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    });
    if (kernelInit.length > 0) {
      const lastInit = kernelInit[kernelInit.length - 1];
      const lastId = `init_${lastInit.step ?? kernelInit.length}`;
      edges.push({
        id: `e_init_last_${id}`,
        source: lastId,
        target: id,
        type: 'smoothstep',
        label: 'then',
        labelStyle: { fill: '#6b8e23', fontSize: 10 },
        labelBgBorderRadius: 4,
        labelBgPadding: [4, 2],
        labelBgStyle: { fill: '#1a2a0a' },
        data: { edgeType: 'steady' },
      });
    }
  });

  return { nodes, edges };
}

const ExecutionFlowDiagram = ({ data, onNodeSelect, selectedNode }) => {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildGraph(data || { kernelInit: [], steadyState: [] }),
    [data]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  const selectedId = useMemo(() => {
    if (!selectedNode) return null;
    if (selectedNode.step != null) return `init_${selectedNode.step}`;
    const idx = (data?.steadyState || []).findIndex(
      (s) => s.name === selectedNode.name
    );
    return idx >= 0 ? `steady_${idx}` : null;
  }, [selectedNode, data?.steadyState]);

  const onNodeClick = useCallback(
    (_, node) => {
      if (node.id.startsWith('steady_')) {
        const idx = parseInt(node.data._steadyIndex ?? node.id.replace('steady_', ''), 10);
        const steady = data?.steadyState?.[idx];
        onNodeSelect?.(steady || node.data);
        return;
      }
      const block = data?.kernelInit?.find(
        (b) => String(b.step ?? 0) === String(node.data.step)
      );
      onNodeSelect?.(block || node.data);
    },
    [data, onNodeSelect]
  );

  useEffect(() => {
    if (!selectedId) {
      setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
      return;
    }
    setNodes((nds) =>
      nds.map((n) => ({ ...n, selected: n.id === selectedId }))
    );
  }, [selectedId, setNodes]);

  return (
    <div className="execution-flow-diagram">
      <div className="diagram-toolbar">
        <span className="diagram-title">Execution flow diagram</span>
        <span className="diagram-hint">
          Click a node to see details • Zoom: scroll • Pan: drag background
        </span>
      </div>
      <div className="diagram-viewport">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={1.5}
          defaultEdgeOptions={{
            type: 'smoothstep',
            style: { stroke: '#4a9eff', strokeWidth: 1.5 },
          }}
          nodesDraggable={true}
          elementsSelectable={true}
          connectionLineStyle={{ stroke: '#4a9eff' }}
        />
      </div>
    </div>
  );
};

export default ExecutionFlowDiagram;
