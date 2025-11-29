import { createSignal, createEffect } from 'solid-js';
import { render } from 'solid-js/web';
import { ReactFlowProvider, Node, Edge } from 'reactflow';
import RuleEditor from './components/RuleEditor';
import NodePalette from './components/NodePalette';
import RuleExpression from './components/RuleExpression';
import CollaborationPanel from './components/CollaborationPanel';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

// 初始化Y.js文档
const ydoc = new Y.Doc();
const provider = new WebsocketProvider('ws://localhost:1234', 'rule-engine', ydoc);
const ymap = ydoc.getMap('rule-engine');

const App = () => {
  const [nodes, setNodes] = createSignal<Node[]>([]);
  const [edges, setEdges] = createSignal<Edge[]>([]);
  const [users, setUsers] = createSignal([
    { id: 'user1', name: '用户1', color: '#007bff' },
    { id: 'user2', name: '用户2', color: '#28a745' },
  ]);
  const [operations, setOperations] = createSignal([
    { userId: 'user1', action: '创建了条件节点', timestamp: new Date() },
    { userId: 'user2', action: '创建了AND节点', timestamp: new Date() },
  ]);

  // 监听Y.js文档变化
  createEffect(() => {
    const handleChange = () => {
      const savedNodes = ymap.get('nodes') || [];
      const savedEdges = ymap.get('edges') || [];
      setNodes(savedNodes);
      setEdges(savedEdges);
    };

    ymap.observe(handleChange);
    return () => ymap.unobserve(handleChange);
  });

  // 保存节点和边到Y.js文档
  const saveToYDoc = (newNodes: Node[], newEdges: Edge[]) => {
    ymap.set('nodes', newNodes);
    ymap.set('edges', newEdges);
  };

  const onNodesChange = (newNodes: Node[]) => {
    setNodes(newNodes);
    saveToYDoc(newNodes, edges());
    setOperations([...operations(), { userId: 'user1', action: '修改了节点位置', timestamp: new Date() }]);
  };

  const onEdgesChange = (newEdges: Edge[]) => {
    setEdges(newEdges);
    saveToYDoc(nodes(), newEdges);
    setOperations([...operations(), { userId: 'user1', action: '修改了边', timestamp: new Date() }]);
  };

  const onConnect = (params: any) => {
    const newEdges = [...edges(), { id: `e${params.source}-${params.target}`, ...params }];
    setEdges(newEdges);
    saveToYDoc(nodes(), newEdges);
    setOperations([...operations(), { userId: 'user1', action: '连接了节点', timestamp: new Date() }]);
  };

  const onDragStart = (event: any, nodeType: any) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(nodeType));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <ReactFlowProvider>
      <div style={{ display: 'flex' }}>
        <NodePalette onDragStart={onDragStart} />
        <RuleEditor
          nodes={nodes()}
          edges={edges()}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
        />
        <RuleExpression nodes={nodes()} edges={edges()} />
        <CollaborationPanel users={users()} operations={operations()} />
      </div>
    </ReactFlowProvider>
  );
};

render(() => <App />, document.getElementById('root') as HTMLElement);