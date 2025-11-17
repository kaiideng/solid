import { createSignal } from 'solid-js';

interface NodePaletteProps {
  onAddNode: (nodeType: string, position: { x: number; y: number }) => void;
}

export function NodePalette(props: NodePaletteProps) {
  const [searchTerm, setSearchTerm] = createSignal('');

  const nodeTypes = [
    { type: 'condition', label: 'Condition', color: '#3498db', icon: '🔍' },
    { type: 'action', label: 'Action', color: '#2ecc71', icon: '⚡' },
    { type: 'operator', label: 'AND Operator', color: '#9b59b6', icon: '🔗' },
    { type: 'operator', label: 'OR Operator', color: '#9b59b6', icon: '🔗' },
    { type: 'value', label: 'Value', color: '#e67e22', icon: '📊' },
    { type: 'group', label: 'Group', color: '#34495e', icon: '📦' },
    // Add more node types as needed (scalable to 1000+)
    { type: 'condition', label: 'Equals', color: '#3498db', icon: '=' },
    { type: 'condition', label: 'Not Equals', color: '#3498db', icon: '≠' },
    { type: 'condition', label: 'Greater Than', color: '#3498db', icon: '>' },
    { type: 'condition', label: 'Less Than', color: '#3498db', icon: '<' },
    { type: 'condition', label: 'Includes', color: '#3498db', icon: '⊂' },
    { type: 'condition', label: 'StartsWith', color: '#3498db', icon: '⌞' },
    { type: 'condition', label: 'EndsWith', color: '#3498db', icon: '⌟' },
  ];

  const filteredNodeTypes = () => {
    const term = searchTerm().toLowerCase();
    return nodeTypes.filter(node => 
      node.label.toLowerCase().includes(term) || 
      node.type.toLowerCase().includes(term)
    );
  };

  const handleDragStart = (e: DragEvent, nodeType: string) => {
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('application/reactflow', nodeType);
    }
  };

  return (
    <div class="node-palette">
      <style>
        {`
          .node-palette {
            padding: 20px;
          }
          .palette-header {
            margin-bottom: 20px;
          }
          .search-input {
            width: 100%;
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 4px;
            font-size: 14px;
          }
          .node-list {
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          .node-item {
            padding: 12px;
            background-color: white;
            border: 2px solid #ddd;
            border-radius: 8px;
            cursor: grab;
            transition: all 0.2s;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          .node-item:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
          }
          .node-item:active {
            cursor: grabbing;
          }
          .node-icon {
            font-size: 18px;
          }
          .node-label {
            font-size: 14px;
            font-weight: 500;
          }
        `}
      </style>

      <div class="palette-header">
        <h3 style={{ margin: '0 0 10px 0' }}>Node Palette</h3>
        <input
          type="text"
          class="search-input"
          placeholder="Search nodes..."
          onInput={(e) => setSearchTerm(e.currentTarget.value)}
        />
      </div>

      <div class="node-list">
        {filteredNodeTypes().map((node, index) => (
          <div
            key={index}
            class="node-item"
            draggable={true}
            onDragStart={(e) => handleDragStart(e as DragEvent, node.type)}
            style={{ borderColor: node.color }}
          >
            <span class="node-icon">{node.icon}</span>
            <span class="node-label">{node.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
