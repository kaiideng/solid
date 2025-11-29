import { createSignal, createEffect } from 'solid-js';
import { ReactFlow, Background, Controls, MiniMap, Node, Edge } from 'reactflow';
import 'reactflow/dist/style.css';

interface RuleEditorProps {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: (nodes: Node[]) => void;
  onEdgesChange: (edges: Edge[]) => void;
  onConnect: (params: any) => void;
}

const RuleEditor = (props: RuleEditorProps) => {
  const [reactFlowInstance, setReactFlowInstance] = createSignal<any>(null);

  return (
    <div style={{ width: '100%', height: '100vh' }}>
      <ReactFlow
        nodes={props.nodes}
        edges={props.edges}
        onNodesChange={(changes) => {
          const newNodes = [...props.nodes];
          changes.forEach((change) => {
            if (change.type === 'position') {
              const nodeIndex = newNodes.findIndex((n) => n.id === change.id);
              if (nodeIndex !== -1) {
                newNodes[nodeIndex] = {
                  ...newNodes[nodeIndex],
                  position: change.position,
                };
              }
            }
          });
          props.onNodesChange(newNodes);
        }}
        onEdgesChange={(changes) => {
          const newEdges = [...props.edges];
          changes.forEach((change) => {
            if (change.type === 'update') {
              const edgeIndex = newEdges.findIndex((e) => e.id === change.id);
              if (edgeIndex !== -1) {
                newEdges[edgeIndex] = {
                  ...newEdges[edgeIndex],
                  ...change.updates,
                };
              }
            }
          });
          props.onEdgesChange(newEdges);
        }}
        onConnect={props.onConnect}
        onInit={setReactFlowInstance}
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
};

export default RuleEditor;