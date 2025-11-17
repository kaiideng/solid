import type { NodeData, EdgeData } from '../types';

export interface GeneratedRule {
  expression: string;
  ast: any;
  executable: (data: any) => boolean;
}

export class RuleGenerator {
  static generate(nodes: NodeData[], edges: EdgeData[]): GeneratedRule {
    // Build node map
    const nodeMap = new Map<string, NodeData>();
    nodes.forEach(node => nodeMap.set(node.id, node));

    // Build adjacency list
    const adjacencyList = new Map<string, string[]>();
    edges.forEach(edge => {
      const targets = adjacencyList.get(edge.source) || [];
      targets.push(edge.target);
      adjacencyList.set(edge.source, targets);
    });

    // Find root nodes (nodes with no incoming edges)
    const rootNodeIds = nodes
      .filter(node => !edges.some(edge => edge.target === node.id))
      .map(node => node.id);

    // Generate AST
    const ast = this.buildAST(rootNodeIds[0], nodeMap, adjacencyList);
    const expression = this.astToExpression(ast);
    const executable = this.astToExecutable(ast);

    // Debug: print AST structure
    console.log('Generated AST:', JSON.stringify(ast, null, 2));

    // 调试：打印生成的AST结构
    console.log('Generated AST:', JSON.stringify(ast, null, 2));
    
    return {
      expression,
      ast,
      executable
    };
  }

  private static buildAST(
    nodeId: string,
    nodeMap: Map<string, NodeData>,
    adjacencyList: Map<string, string[]>
  ): any {
    const node = nodeMap.get(nodeId);
    if (!node) throw new Error(`Node ${nodeId} not found`);

    const children = adjacencyList.get(nodeId) || [];
    const childASTs = children.map(childId => this.buildAST(childId, nodeMap, adjacencyList));

    // Group节点默认设置AND操作符
    const nodeData = node.type === 'group' && !node.properties ? { operator: 'AND' } : node.properties;

    return {
      type: node.type,
      data: nodeData,
      children: childASTs
    };
  }

  private static astToExpression(ast: any): string {
    if (!ast) return '';

    switch (ast.type) {
      case 'group':
        return `(${ast.children.map((child: any) => this.astToExpression(child)).join(' ')})`;
      case 'operator':
        return ast.data.operator;
      case 'condition':
        return `${ast.data.field} ${ast.data.operator} ${ast.data.value}`;
      case 'value':
        return JSON.stringify(ast.data.value);
      default:
        return '';
    }
  }

  private static astToExecutable(ast: any): (data: any) => boolean {
    return (data: any) => this.evaluateAST(ast, data);
  }

  private static evaluateAST(ast: any, data: any): boolean {
    if (!ast) return true;

    console.log('Evaluating AST node:', ast.type, ast.data);

    switch (ast.type) {
      case 'group':
        // Groups should be evaluated as AND by default
        const groupResult = ast.children.every((child: any) => this.evaluateAST(child, data));
        console.log('Group result:', groupResult);
        return groupResult;
      case 'operator':
        if (ast.data.operator === 'AND') {
          const andResult = ast.children.every((child: any) => this.evaluateAST(child, data));
          console.log('AND operator result:', andResult);
          return andResult;
        } else if (ast.data.operator === 'OR') {
          const orResult = ast.children.some((child: any) => this.evaluateAST(child, data));
          console.log('OR operator result:', orResult);
          return orResult;
        }
        return true;
      case 'condition':
        const { field, operator, value } = ast.data;
        const left = data[field];
        const right = value;

        console.log('Condition check:', field, operator, value, '|', left, 'vs', right);

        // If the field doesn't exist in the data, return false
        if (left === undefined) {
          console.log('Field', field, 'not found in data');
          return false;
        }

        let conditionResult;
        switch (operator) {
          case '=':
            conditionResult = left == right;
            break;
          case '==':
            conditionResult = left == right;
            break;
          case '===':
            conditionResult = left === right;
            break;
          case '!=':
            conditionResult = left != right;
            break;
          case '!==':
            conditionResult = left !== right;
            break;
          case '>':
            conditionResult = left > right;
            break;
          case '<':
            conditionResult = left < right;
            break;
          case '>=':
            conditionResult = left >= right;
            break;
          case '<=':
            conditionResult = left <= right;
            break;
          case 'includes':
            conditionResult = Array.isArray(left) && left.includes(right);
            break;
          case 'startsWith':
            conditionResult = typeof left === 'string' && left.startsWith(right);
            break;
          case 'endsWith':
            conditionResult = typeof left === 'string' && left.endsWith(right);
            break;
          default:
            conditionResult = false;
        }

        console.log('Condition result:', conditionResult);
        return conditionResult;
      default:
        return true;
    }
  }
}
