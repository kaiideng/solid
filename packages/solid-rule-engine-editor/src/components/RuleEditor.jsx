import { createSignal, createEffect } from 'solid-js';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  NodeTypes,
} from 'reactflow';
import 'reactflow/dist/style.css';
import ConditionNode from './nodes/ConditionNode';
import ActionNode from './nodes/ActionNode';
import { v4 as uuidv4 } from 'uuid';

const nodeTypes = {
  condition: ConditionNode,
  action: ActionNode,
};

const initialNodes = [
  {
    id: '1',
    type: 'condition',
    position: { x: 100, y: 100 },
    data: { condition: 'age > 18', onUpdate: (value) => console.log(value) },
  },
  {
    id: '2',
    type: 'action',
    position: { x: 400, y: 100 },
    data: { action: 'grant access', onUpdate: (value) => console.log(value) },
  },
];

const initialEdges = [
  {
    id: 'e1-2',
    source: '1',
    target: '2',
  },
];

const RuleEditor = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [reactFlowInstance, setReactFlowInstance] = createSignal(null);

  const onConnect = (params) => {
    setEdges((eds) => addEdge(params, eds));
  };

  const onDragOver = (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };

  const onDrop = (event) => {
    event.preventDefault();

    const type = event.dataTransfer.getData('application/reactflow');

    if (typeof type === 'undefined' || !type) {
      return;
    }

    const position = reactFlowInstance().project({
      x: event.clientX - 100,
      y: event.clientY - 50,
    });

    const newNode = {
      id: uuidv4(),
      type,
      position,
      data: {
        [type === 'condition' ? 'condition' : 'action']: '',
        onUpdate: (value) => console.log(value),
      },
    };

    setNodes((nds) => nds.concat(newNode));
  };

  const handleNodeRemove = (nodeId) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
  };

  const nodesWithRemove = nodes.map((node) => ({
    ...node,
    data: {
      ...node.data,
      onRemove: handleNodeRemove,
    },
  }));

  return (
    <div class="w-full h-full">
      <ReactFlow
        nodes={nodesWithRemove}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={setReactFlowInstance}
        onDrop={onDrop}
        onDragOver={onDragOver}
        nodeTypes={nodeTypes}
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
};

export default RuleEditor;
