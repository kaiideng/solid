import { createMemo } from 'solid-js';
import { Node, Edge } from 'reactflow';

interface RuleExpressionProps {
  nodes: Node[];
  edges: Edge[];
}

const RuleExpression = (props: RuleExpressionProps) => {
  const generateExpression = createMemo(() => {
    // 简单的规则表达式生成逻辑，实际需要更复杂的逻辑
    if (props.nodes.length === 0) return '暂无规则';
    
    const rootNode = props.nodes.find((node) => 
      !props.edges.find((edge) => edge.target === node.id)
    );
    
    if (!rootNode) return '规则结构不完整';
    
    const buildExpression = (nodeId: string): string => {
      const node = props.nodes.find((n) => n.id === nodeId);
      if (!node) return '';
      
      const outgoingEdges = props.edges.filter((edge) => edge.source === nodeId);
      const children = outgoingEdges.map((edge) => buildExpression(edge.target));
      
      switch (node.type) {
        case 'condition':
          return `(${node.data.label || '条件'})`;
        case 'action':
          return `执行(${node.data.label || '动作'})`;
        case 'and':
          return `(${children.join(' AND ')})`;
        case 'or':
          return `(${children.join(' OR ')})`;
        case 'not':
          return `NOT (${children[0] || ''})`;
        default:
          return '';
      }
    };
    
    return buildExpression(rootNode.id);
  });

  return (
    <div style={{ width: '300px', height: '100vh', background: '#f5f5f5', padding: '20px', borderLeft: '1px solid #ddd' }}>
      <h3 style={{ marginBottom: '20px' }}>规则表达式</h3>
      <div style={{ background: '#fff', padding: '15px', borderRadius: '5px', border: '1px solid #ddd', whiteSpace: 'pre-wrap' }}>
        {generateExpression()}
      </div>
    </div>
  );
};

export default RuleExpression;