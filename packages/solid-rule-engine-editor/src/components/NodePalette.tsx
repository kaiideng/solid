import { createSignal } from 'solid-js';

const nodeTypes = [
  { id: 'condition', label: '条件节点', color: '#555' },
  { id: 'action', label: '动作节点', color: '#007bff' },
  { id: 'and', label: 'AND节点', color: '#28a745' },
  { id: 'or', label: 'OR节点', color: '#dc3545' },
  { id: 'not', label: 'NOT节点', color: '#ffc107' },
];

interface NodePaletteProps {
  onDragStart: (event: any, nodeType: any) => void;
}

const NodePalette = (props: NodePaletteProps) => {
  return (
    <div style={{ width: '250px', height: '100vh', background: '#f5f5f5', padding: '20px', borderRight: '1px solid #ddd' }}>
      <h3 style={{ marginBottom: '20px' }}>节点库</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {nodeTypes.map((nodeType) => (
          <div
            key={nodeType.id}
            draggable
            onDragStart={(e) => props.onDragStart(e, nodeType)}
            style={{
              padding: '10px',
              background: nodeType.color,
              color: '#fff',
              borderRadius: '5px',
              cursor: 'move',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span>{nodeType.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default NodePalette;