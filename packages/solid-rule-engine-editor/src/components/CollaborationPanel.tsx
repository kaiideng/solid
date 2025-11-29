import { createSignal, For } from 'solid-js';

interface User {
  id: string;
  name: string;
  color: string;
}

interface Operation {
  userId: string;
  action: string;
  timestamp: Date;
}

interface CollaborationPanelProps {
  users: User[];
  operations: Operation[];
}

const CollaborationPanel = (props: CollaborationPanelProps) => {
  return (
    <div style={{ position: 'fixed', top: '10px', right: '10px', background: 'rgba(255, 255, 255, 0.9)', padding: '15px', borderRadius: '5px', boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)', zIndex: 1000 }}>
      <h4 style={{ marginBottom: '10px' }}>在线用户</h4>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '15px' }}>
        <For each={props.users}>
          {(user) => (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '3px 8px', background: user.color, color: '#fff', borderRadius: '12px', fontSize: '12px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#fff' }}></div>
              <span>{user.name}</span>
            </div>
          )}
        </For>
      </div>
      <h4 style={{ marginBottom: '10px' }}>操作轨迹</h4>
      <div style={{ maxHeight: '200px', overflowY: 'auto', fontSize: '12px' }}>
        <For each={props.operations.slice(-10).reverse()}>
          {(operation) => {
            const user = props.users.find((u) => u.id === operation.userId);
            return (
              <div style={{ marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: user?.color || '#999' }}></div>
                <span>{user?.name || '未知用户'} {operation.action}</span>
                <span style={{ color: '#999', fontSize: '10px' }}>
                  {operation.timestamp.toLocaleTimeString()}
                </span>
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
};

export default CollaborationPanel;