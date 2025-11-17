import { createSignal, onMount, onCleanup } from 'solid-js';
import type { NodeData, EdgeData, UserData } from '../types';

interface GraphCanvasProps {
  nodes: NodeData[];
  edges: EdgeData[];
  users: UserData[];
  onNodeSelect: (nodeId: string | null) => void;
  onNodeUpdate: (nodeId: string, updates: Partial<NodeData>) => void;
  onNodeDelete: (nodeId: string) => void;
  onEdgeAdd: (edge: EdgeData) => void;
  onEdgeDelete: (edgeId: string) => void;
  readOnly?: boolean;
}

export function GraphCanvas(props: GraphCanvasProps) {
  const canvasRef = createSignal<HTMLDivElement | null>(null);
  const [draggingNode, setDraggingNode] = createSignal<string | null>(null);
  const [dragOffset, setDragOffset] = createSignal({ x: 0, y: 0 });
  const [connecting, setConnecting] = createSignal<string | null>(null);
  const [tempEdge, setTempEdge] = createSignal<{ source: string; targetX: number; targetY: number } | null>(null);

  onMount(() => {
    const canvas = canvasRef();
    if (!canvas) return;

    // Handle drop event for new nodes
    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      if (!canvas || props.readOnly) return;

      const nodeType = e.dataTransfer?.getData('application/reactflow');
      if (!nodeType) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      props.onNodeSelect(null);
      
      // Call onAddNode with the node type and position
      // Note: This will be handled by the parent component with collaboration
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    canvas.addEventListener('drop', handleDrop);
    canvas.addEventListener('dragover', handleDragOver);

    onCleanup(() => {
      canvas.removeEventListener('drop', handleDrop);
      canvas.removeEventListener('dragover', handleDragOver);
    });
  });

  const handleNodeMouseDown = (e: MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (props.readOnly) return;

    const node = props.nodes.find(n => n.id === nodeId);
    if (!node) return;

    setDraggingNode(nodeId);
    setDragOffset({
      x: e.clientX - node.position.x,
      y: e.clientY - node.position.y
    });

    props.onNodeSelect(nodeId);
  };

  const handleMouseMove = (e: MouseEvent) => {
    const canvas = canvasRef();
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (draggingNode()) {
      const nodeId = draggingNode()!;
      props.onNodeUpdate(nodeId, {
        position: { x, y }
      });
    }

    if (connecting()) {
      setTempEdge({
        source: connecting()!,
        targetX: x,
        targetY: y
      });
    }
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
    if (connecting()) {
      setConnecting(null);
      setTempEdge(null);
    }
  };

  const handleConnectStart = (e: MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (props.readOnly) return;
    setConnecting(nodeId);
  };

  const handleConnectEnd = (e: MouseEvent, targetNodeId: string) => {
    e.stopPropagation();
    if (!connecting() || props.readOnly) return;

    const source = connecting()!;
    const target = targetNodeId;

    if (source !== target) {
      const edge: EdgeData = {
        id: `${source}-${target}-${Date.now()}`,
        source,
        target
      };
      props.onEdgeAdd(edge);
    }

    setConnecting(null);
    setTempEdge(null);
  };

  const handleNodeDoubleClick = (e: MouseEvent, nodeId: string) => {
    e.stopPropagation();
    // Could open a node editor here
  };

  const handleEdgeClick = (e: MouseEvent, edgeId: string) => {
    e.stopPropagation();
    if (props.readOnly) return;
    props.onEdgeDelete(edgeId);
  };

  // Render edges
  const renderEdges = () => {
    return props.edges.map(edge => {
      const sourceNode = props.nodes.find(n => n.id === edge.source);
      const targetNode = props.nodes.find(n => n.id === edge.target);
      if (!sourceNode || !targetNode) return null;

      return (
        <line
          key={edge.id}
          x1={sourceNode.position.x + 75}
          y1={sourceNode.position.y + 40}
          x2={targetNode.position.x + 75}
          y2={targetNode.position.y + 40}
          stroke="#9b59b6"
          strokeWidth="2"
          cursor="pointer"
          onClick={(e) => handleEdgeClick(e as any, edge.id)}
        />
      );
    });
  };

  // Render temp edge during connection
  const renderTempEdge = () => {
    if (!tempEdge() || !connecting()) return null;
    const sourceNode = props.nodes.find(n => n.id === connecting());
    if (!sourceNode) return null;

    return (
      <line
        x1={sourceNode.position.x + 75}
        y1={sourceNode.position.y + 40}
        x2={tempEdge()?.targetX}
        y2={tempEdge()?.targetY}
        stroke="#9b59b6"
        strokeWidth="2"
        strokeDasharray="5,5"
      />
    );
  };

  return (
    <div
      ref={canvasRef}
      class="graph-canvas"
      onMouseMove={(e) => handleMouseMove(e as MouseEvent)}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <style>
        {`
          .graph-canvas {
            width: 100%;
            height: 100%;
            background-color: #fafafa;
            background-image: 
              linear-gradient(rgba(0, 0, 0, 0.05) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0, 0, 0, 0.05) 1px, transparent 1px);
            background-size: 20px 20px;
            position: relative;
            overflow: auto;
          }
          svg {
            width: 100%;
            height: 100%;
            position: absolute;
            top: 0;
            left: 0;
            pointer-events: none;
          }
          line {
            pointer-events: auto;
          }
          .node {
            position: absolute;
            width: 150px;
            height: 80px;
            background-color: white;
            border: 2px solid #3498db;
            border-radius: 8px;
            padding: 12px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
            cursor: move;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            gap: 8px;
            user-select: none;
            transition: all 0.2s;
          }
          .node:hover {
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          }
          .node.selected {
            border-color: #e74c3c;
            box-shadow: 0 0 0 3px rgba(231, 76, 60, 0.1);
          }
          .node-handle {
            position: absolute;
            width: 12px;
            height: 12px;
            background-color: #9b59b6;
            border: 2px solid white;
            border-radius: 50%;
            cursor: crosshair;
            box-shadow: 0 0 4px rgba(0, 0, 0, 0.2);
          }
          .node-handle.source {
            right: -6px;
            top: 50%;
            transform: translateY(-50%);
          }
          .node-handle.target {
            left: -6px;
            top: 50%;
            transform: translateY(-50%);
          }
          .node-label {
            font-size: 14px;
            font-weight: 600;
            color: #2c3e50;
          }
          .node-type {
            font-size: 12px;
            color: #7f8c8d;
          }
          .user-cursor {
            position: absolute;
            width: 20px;
            height: 20px;
            border: 2px solid;
            border-radius: 50%;
            pointer-events: none;
            transform: translate(-50%, -50%);
          }
          .user-label {
            position: absolute;
            font-size: 12px;
            font-weight: 500;
            color: white;
            background-color: rgba(0, 0, 0, 0.7);
            padding: 2px 6px;
            border-radius: 4px;
            pointer-events: none;
            white-space: nowrap;
            transform: translate(-50%, 15px);
          }
        `}
      </style>

      {/* SVG for edges */}
      <svg>{renderEdges()}{renderTempEdge()}</svg>

      {/* Render nodes */}
      {props.nodes.map(node => (
        <div
          key={node.id}
          class={`node ${selectedNode() === node.id ? 'selected' : ''}`}
          style={{
            left: `${node.position.x}px`,
            top: `${node.position.y}px`,
            borderColor: node.type === 'condition' ? '#3498db' :
                         node.type === 'action' ? '#2ecc71' :
                         node.type === 'operator' ? '#9b59b6' :
                         node.type === 'value' ? '#e67e22' : '#34495e'
          }}
          onMouseDown={(e) => handleNodeMouseDown(e as MouseEvent, node.id)}
          onDoubleClick={(e) => handleNodeDoubleClick(e as MouseEvent, node.id)}
        >
          <div class="node-handle source"
               onMouseDown={(e) => handleConnectStart(e as MouseEvent, node.id)}>
          </div>
          <div class="node-handle target"
               onMouseDown={(e) => handleConnectEnd(e as MouseEvent, node.id)}>
          </div>
          <div class="node-label">{node.label}</div>
          <div class="node-type">{node.type}</div>
        </div>
      ))}

      {/* Render user cursors */}
      {props.users.map(user => {
        if (!user.cursorPosition) return null;
        return (
          <div key={user.id}>
            <div
              class="user-cursor"
              style={{ 
                left: `${user.cursorPosition.x}px`,
                top: `${user.cursorPosition.y}px`,
                borderColor: user.color
              }}
            />
            <div
              class="user-label"
              style={{ 
                left: `${user.cursorPosition.x}px`,
                top: `${user.cursorPosition.y}px`
              }}
            >
              {user.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}
