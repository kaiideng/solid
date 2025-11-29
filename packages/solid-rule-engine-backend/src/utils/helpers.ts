import { v4 as uuidv4 } from 'uuid';
import { Node, Connection } from '../models/Rule';

/**
 * 生成唯一ID
 */
export const generateId = (): string => {
  return uuidv4();
};

/**
 * 格式化日期时间
 */
export const formatDateTime = (date: Date): string => {
  return new Date(date).toISOString().replace('T', ' ').substring(0, 19);
};

/**
 * 生成随机颜色
 */
export const generateRandomColor = (): string => {
  return `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`;
};

/**
 * 生成规则表达式
 */
export const generateRuleExpression = (nodes: Node[], connections: Connection[]): string => {
  try {
    // 查找开始节点
    const startNode = nodes.find(n => n.type === 'start');
    if (!startNode) {
      return '// 缺少开始节点';
    }

    // 构建执行函数
    let expression = 'function executeRule(context) {\n';
    expression += '  try {\n';
    
    // 记录节点执行结果
    const nodeResults: Record<string, string> = {};
    
    // 处理条件节点
    nodes.filter(n => n.type === 'condition').forEach(node => {
      if (node.config) {
        const { property, operator, value } = node.config;
        const resultVar = `result_${node.id.replace(/-/g, '_')}`;
        nodeResults[node.id] = resultVar;
        
        // 生成条件表达式
        let conditionExpr = `context.${property}`;
        
        // 处理不同类型的操作符
        switch (operator) {
          case '==':
          case '!=':
          case '>':
          case '<':
          case '>=':
          case '<=':
            conditionExpr += ` ${operator} ${JSON.stringify(value)}`;
            break;
          case 'contains':
            conditionExpr = `${conditionExpr} && ${conditionExpr}.includes(${JSON.stringify(value)})`;
            break;
          case 'startsWith':
            conditionExpr = `${conditionExpr} && ${conditionExpr}.startsWith(${JSON.stringify(value)})`;
            break;
          case 'endsWith':
            conditionExpr = `${conditionExpr} && ${conditionExpr}.endsWith(${JSON.stringify(value)})`;
            break;
          case 'regex':
            conditionExpr = `new RegExp(${JSON.stringify(value)}).test(${conditionExpr})`;
            break;
          default:
            conditionExpr += ` ${operator} ${JSON.stringify(value)}`;
        }
        
        expression += `    const ${resultVar} = ${conditionExpr};\n`;
      }
    });
    
    // 处理逻辑节点 (AND/OR)
    nodes.filter(n => n.type === 'and' || n.type === 'or').forEach(node => {
      const resultVar = `result_${node.id.replace(/-/g, '_')}`;
      nodeResults[node.id] = resultVar;
      
      // 查找输入连接
      const inputConnections = connections.filter(c => c.targetId === node.id);
      
      if (inputConnections.length > 0) {
        const inputResults = inputConnections
          .map(conn => nodeResults[conn.sourceId])
          .filter(Boolean);
        
        if (inputResults.length > 0) {
          const operator = node.type === 'and' ? ' && ' : ' || ';
          expression += `    const ${resultVar} = ${inputResults.join(operator)};\n`;
        } else {
          expression += `    const ${resultVar} = ${node.type === 'and' ? 'true' : 'false'};\n`;
        }
      }
    });
    
    // 处理动作节点
    nodes.filter(n => n.type === 'action').forEach(node => {
      if (node.config && node.config.actionType) {
        const actionType = node.config.actionType;
        
        switch (actionType) {
          case 'log':
            expression += `    console.log(${JSON.stringify(node.config.message || 'Action executed')});\n`;
            break;
          case 'set':
            if (node.config.property && node.config.value !== undefined) {
              expression += `    context.${node.config.property} = ${JSON.stringify(node.config.value)};\n`;
            }
            break;
          case 'throw':
            expression += `    throw new Error(${JSON.stringify(node.config.message || 'Rule action error')});\n`;
            break;
          default:
            expression += `    // Action: ${actionType}\n`;
        }
      }
    });
    
    // 返回最终结果
    expression += '    return true;\n';
    expression += '  } catch (error) {\n';
    expression += '    console.error("Rule execution error:", error);\n';
    expression += '    return false;\n';
    expression += '  }\n';
    expression += '}\n';
    
    return expression;
  } catch (error) {
    return `// 生成表达式失败: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
};

/**
 * 验证规则结构
 */
export const validateRuleStructure = (nodes: Node[], connections: Connection[]): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  
  // 检查是否有开始节点
  const startNodes = nodes.filter(n => n.type === 'start');
  if (startNodes.length === 0) {
    errors.push('规则必须包含开始节点');
  } else if (startNodes.length > 1) {
    errors.push('规则只能包含一个开始节点');
  }
  
  // 检查是否有结束节点
  const endNodes = nodes.filter(n => n.type === 'end');
  if (endNodes.length === 0) {
    errors.push('规则必须包含结束节点');
  }
  
  // 检查节点ID唯一性
  const nodeIds = new Set<string>();
  nodes.forEach(node => {
    if (nodeIds.has(node.id)) {
      errors.push(`节点ID重复: ${node.id}`);
    } else {
      nodeIds.add(node.id);
    }
  });
  
  // 检查连接ID唯一性
  const connectionIds = new Set<string>();
  connections.forEach(conn => {
    if (connectionIds.has(conn.id)) {
      errors.push(`连接ID重复: ${conn.id}`);
    } else {
      connectionIds.add(conn.id);
    }
  });
  
  // 检查连接引用的节点是否存在
    connections.forEach(conn => {
      if (!nodeIds.has(conn.sourceId)) {
        errors.push(`连接引用了不存在的源节点: ${conn.sourceId}`);
      }
      if (!nodeIds.has(conn.targetId)) {
        errors.push(`连接引用了不存在的目标节点: ${conn.targetId}`);
      }
    });
  
  // 检查开始节点没有入边
  const startNode = startNodes[0];
  if (startNode) {
    const incomingConnections = connections.filter(c => c.targetId === startNode.id);
    if (incomingConnections.length > 0) {
      errors.push('开始节点不应该有入边');
    }
  }
  
  // 检查结束节点没有出边
  endNodes.forEach(endNode => {
    const outgoingConnections = connections.filter(c => c.sourceId === endNode.id);
    if (outgoingConnections.length > 0) {
      errors.push(`结束节点不应该有出边: ${endNode.id}`);
    }
  });
  
  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * 安全执行代码
 */
export const safeExecute = (code: string, context: any): any => {
  // 创建安全的执行环境
  const sandbox = {
    context,
    console: {
      log: () => {},
      error: () => {},
      warn: () => {},
      info: () => {},
    },
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
  };
  
  try {
    // 使用Function构造器执行代码
    const fn = new Function('context', 'console', 'Date', 'Math', 'JSON', 'Array', 'Object', 'String', 'Number', 'Boolean', 'RegExp', 
      code + '\nreturn executeRule(context);');
    
    return fn(
      sandbox.context,
      sandbox.console,
      sandbox.Date,
      sandbox.Math,
      sandbox.JSON,
      sandbox.Array,
      sandbox.Object,
      sandbox.String,
      sandbox.Number,
      sandbox.Boolean,
      sandbox.RegExp
    );
  } catch (error) {
    throw new Error(`执行失败: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

/**
 * 深拷贝对象
 */
export const deepClone = <T>(obj: T): T => {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as any;
  }
  
  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as any;
  }
  
  if (obj instanceof Object) {
    const clonedObj: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        clonedObj[key] = deepClone(obj[key]);
      }
    }
    return clonedObj;
  }
  
  return obj;
};

/**
 * 生成唯一的文件名
 */
export const generateUniqueFilename = (originalName: string): string => {
  const timestamp = Date.now();
  const extension = originalName.split('.').pop() || '';
  const nameWithoutExt = originalName.replace(`.${extension}`, '');
  return `${nameWithoutExt}_${timestamp}.${extension}`;
};

/**
 * 计算两个对象之间的差异
 */
export const diffObjects = (oldObj: any, newObj: any): Record<string, any> => {
  const diff: Record<string, any> = {};
  
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
  
  allKeys.forEach(key => {
    if (oldObj[key] !== newObj[key]) {
      diff[key] = {
        old: oldObj[key],
        new: newObj[key],
      };
    }
  });
  
  return diff;
};