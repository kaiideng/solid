import { createSignal, onMount, onCleanup } from 'solid-js';
import { CollaborationManager } from '../utils/CollaborationManager';
import { RuleGenerator } from '../utils/ruleGenerator';
import { NodePalette } from './NodePalette';
import { GraphCanvas } from './GraphCanvas';
import { RulePreview } from './RulePreview';
import { UserPanel } from './UserPanel';
import type { NodeData, EdgeData, UserData, OperationTrajectory } from '../types';

interface RuleEngineEditorProps {
  onRuleChange?: (rule: any) => void;
  roomId: string;
  userId: string;
  userName: string;
  initialRule?: any;
  readOnly?: boolean;
}

export function RuleEngineEditor(props: RuleEngineEditorProps) {
  const [nodes, setNodes] = createSignal<NodeData[]>([]);
  const [edges, setEdges] = createSignal<EdgeData[]>([]);
  const [users, setUsers] = createSignal<UserData[]>([]);
  const [trajectories, setTrajectories] = createSignal<OperationTrajectory[]>([]);
  const [selectedNode, setSelectedNode] = createSignal<string | null>(null);
  const [collabManager, setCollabManager] = createSignal<CollaborationManager | null>(null);

  onMount(() => {
    // Initialize collaboration manager
    const manager = new CollaborationManager(
      props.roomId,
      props.userId,
      props.userName
    );
    setCollabManager(manager);

    // Set up listeners
    manager.onNodesChange(setNodes);
    manager.onEdgesChange(setEdges);
    manager.onUsersChange(setUsers);
    manager.onTrajectoriesChange(setTrajectories);

    // If initial rule is provided and no nodes exist yet
    if (props.initialRule && manager.getNodes().length === 0) {
      props.initialRule.nodes.forEach((node: NodeData) => manager.addNode(node));
      props.initialRule.edges.forEach((edge: EdgeData) => manager.addEdge(edge));
    }
  });

  onCleanup(() => {
    collabManager()?.destroy();
  });

  const handleAddNode = (nodeType: string, position: { x: number; y: number }) => {
    if (!collabManager() || props.readOnly) return;

    const newNode: NodeData = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: nodeType as any,
      label: `${nodeType} ${Date.now()}`,
      properties: {},
      position
    };

    collabManager()?.addNode(newNode);
  };

  const handleUpdateNode = (nodeId: string, updates: Partial<NodeData>) => {
    if (!collabManager() || props.readOnly) return;
    collabManager()?.updateNode(nodeId, updates);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!collabManager() || props.readOnly) return;
    collabManager()?.deleteNode(nodeId);
  };

  const handleAddEdge = (edge: EdgeData) => {
    if (!collabManager() || props.readOnly) return;
    collabManager()?.addEdge(edge);
  };

  const handleDeleteEdge = (edgeId: string) => {
    if (!collabManager() || props.readOnly) return;
    collabManager()?.deleteEdge(edgeId);
  };

  const handleNodeSelect = (nodeId: string | null) => {
    setSelectedNode(nodeId);
  };

  // Generate rule expression whenever nodes or edges change
  const generatedRule = () => {
    return RuleGenerator.generate(nodes(), edges());
  };

  // Notify parent component when rule changes
  const rule = generatedRule();
  if (props.onRuleChange) {
    props.onRuleChange(rule);
  }

  return (
    <div class="rule-engine-editor">
      <style>
        {`
          .rule-engine-editor {
            width: 100%;
            height: 100vh;
            display: flex;
            flex-direction: column;
            background-color: #f5f5f5;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
          }
          .editor-header {
            height: 60px;
            background-color: #2c3e50;
            color: white;
            display: flex;
            align-items: center;
            padding: 0 20px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          }
          .editor-body {
            flex: 1;
            display: flex;
            overflow: hidden;
          }
          .left-panel {
            width: 250px;
            background-color: white;
            border-right: 1px solid #ddd;
            overflow-y: auto;
          }
          .center-panel {
            flex: 1;
            position: relative;
            overflow: hidden;
          }
          .right-panel {
            width: 300px;
            background-color: white;
            border-left: 1px solid #ddd;
            display: flex;
            flex-direction: column;
          }
        `}
      </style>

      <div class="editor-header">
        <h1 style={{ margin: 0, fontSize: '20px' }}>Solid Rule Engine Editor</h1>
      </div>

      <div class="editor-body">
        <div class="left-panel">
          <NodePalette onAddNode={handleAddNode} />
        </div>

        <div class="center-panel">
          <GraphCanvas
            nodes={nodes()}
            edges={edges()}
            users={users()}
            onNodeSelect={handleNodeSelect}
            onNodeUpdate={handleUpdateNode}
            onNodeDelete={handleDeleteNode}
            onEdgeAdd={handleAddEdge}
            onEdgeDelete={handleDeleteEdge}
            readOnly={props.readOnly}
          />
        </div>

        <div class="right-panel">
          <RulePreview rule={rule} />
          <UserPanel users={users()} trajectories={trajectories()} />
        </div>
      </div>
    </div>
  );
}
