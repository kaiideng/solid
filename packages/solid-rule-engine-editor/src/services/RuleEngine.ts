interface RuleNode {
  id: string;
  type: 'condition' | 'action' | 'and' | 'or' | 'not';
  data: { label: string };
}

interface RuleEdge {
  id: string;
  source: string;
  target: string;
}

class RuleEngine {
  // 解析规则为可执行的表达式
  parseRule(nodes: RuleNode[], edges: RuleEdge[]): any {
    const rootNode = nodes.find((node) => 
      !edges.find((edge) => edge.target === node.id)
    );
    
    if (!rootNode) throw new Error('规则结构不完整');
    
    const buildExpression = (nodeId: string): any => {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return null;
      
      const outgoingEdges = edges.filter((edge) => edge.source === nodeId);
      const children = outgoingEdges.map((edge) => buildExpression(edge.target));
      
      switch (node.type) {
        case 'condition':
          return () => {
            // 实际条件判断逻辑，这里简化为随机返回true/false
            return Math.random() > 0.5;
          };
        case 'action':
          return () => {
            console.log(`执行动作: ${node.data.label}`);
            return true;
          };
        case 'and':
          return () => {
            return children.every((child) => child && child());
          };
        case 'or':
          return () => {
            return children.some((child) => child && child());
          };
        case 'not':
          return () => {
            return !(children[0] && children[0]());
          };
        default:
          return null;
      }
    };
    
    return buildExpression(rootNode.id);
  }

  // 执行规则
  executeRule(nodes: RuleNode[], edges: RuleEdge[]): boolean {
    const expression = this.parseRule(nodes, edges);
    if (!expression) return false;
    
    try {
      return expression();
    } catch (error) {
      console.error('规则执行错误:', error);
      return false;
    }
  }

  // 验证规则结构
  validateRule(nodes: RuleNode[], edges: RuleEdge[]): boolean {
    const rootNode = nodes.find((node) => 
      !edges.find((edge) => edge.target === node.id)
    );
    
    if (!rootNode) return false;
    
    const visited = new Set<string>();
    const queue = [rootNode.id];
    
    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      if (visited.has(nodeId)) continue;
      visited.add(nodeId);
      
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return false;
      
      const outgoingEdges = edges.filter((edge) => edge.source === nodeId);
      for (const edge of outgoingEdges) {
        queue.push(edge.target);
      }
    }
    
    // 确保所有节点都可达
    return visited.size === nodes.length;
  }
}

export default new RuleEngine();