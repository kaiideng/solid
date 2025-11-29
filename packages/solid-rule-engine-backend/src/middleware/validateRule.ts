import { Request, Response, NextFunction } from 'express';

/**
 * 验证规则数据的中间件
 */
const validateRule = (req: Request, res: Response, next: NextFunction) => {
  try {
    const ruleData = req.body;
    const errors: string[] = [];
    
    // 验证必填字段
    if (!ruleData.name || typeof ruleData.name !== 'string' || ruleData.name.trim() === '') {
      errors.push('规则名称不能为空');
    }
    
    if (!ruleData.description || typeof ruleData.description !== 'string') {
      errors.push('规则描述必须是字符串');
    }
    
    // 验证节点数组
    if (!Array.isArray(ruleData.nodes)) {
      errors.push('节点必须是数组格式');
    } else {
      // 验证每个节点
      ruleData.nodes.forEach((node: any, index: number) => {
        if (!node.id || typeof node.id !== 'string') {
          errors.push(`节点 ${index} 缺少有效ID`);
        }
        
        if (!node.type || !['condition', 'action', 'start', 'end', 'and', 'or'].includes(node.type)) {
          errors.push(`节点 ${index} 类型无效`);
        }
        
        if (typeof node.x !== 'number' || typeof node.y !== 'number') {
          errors.push(`节点 ${index} 缺少有效位置坐标`);
        }
        
        // 验证条件节点
        if (node.type === 'condition') {
          if (!node.config || !node.config.property) {
            errors.push(`条件节点 ${index} 缺少属性配置`);
          }
          if (!node.config || !node.config.operator) {
            errors.push(`条件节点 ${index} 缺少操作符`);
          }
        }
        
        // 验证动作节点
        if (node.type === 'action') {
          if (!node.config || !node.config.actionType) {
            errors.push(`动作节点 ${index} 缺少动作类型`);
          }
        }
      });
    }
    
    // 验证连接数组
    if (!Array.isArray(ruleData.connections)) {
      errors.push('连接必须是数组格式');
    } else {
      // 验证每个连接
      ruleData.connections.forEach((connection: any, index: number) => {
        if (!connection.id || typeof connection.id !== 'string') {
          errors.push(`连接 ${index} 缺少有效ID`);
        }
        
        if (!connection.sourceId || typeof connection.sourceId !== 'string') {
          errors.push(`连接 ${index} 缺少源节点`);
        }
        
        if (!connection.targetId || typeof connection.targetId !== 'string') {
          errors.push(`连接 ${index} 缺少目标节点`);
        }
        
        if (!connection.sourcePort || typeof connection.sourcePort !== 'string') {
          errors.push(`连接 ${index} 缺少源端口`);
        }
        
        if (!connection.targetPort || typeof connection.targetPort !== 'string') {
          errors.push(`连接 ${index} 缺少目标端口`);
        }
      });
    }
    
    // 验证规则结构完整性
    if (ruleData.nodes && ruleData.connections) {
      // 检查是否有开始节点
      const hasStartNode = ruleData.nodes.some((node: any) => node.type === 'start');
      if (!hasStartNode) {
        errors.push('规则必须包含开始节点');
      }
      
      // 检查是否有结束节点
      const hasEndNode = ruleData.nodes.some((node: any) => node.type === 'end');
      if (!hasEndNode) {
        errors.push('规则必须包含结束节点');
      }
    }
    
    // 验证规则表达式（如果提供）
    if (ruleData.expression && typeof ruleData.expression !== 'string') {
      errors.push('规则表达式必须是字符串格式');
    }
    
    // 返回错误信息或继续处理
    if (errors.length > 0) {
      return res.status(400).json({
        error: '规则验证失败',
        message: '提供的规则数据无效',
        details: errors,
      });
    }
    
    // 验证通过，继续处理
    next();
  } catch (error) {
    res.status(500).json({
      error: '验证过程中发生错误',
      message: '规则验证失败',
    });
  }
};

/**
 * 验证规则ID参数的中间件
 */
export const validateRuleId = (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  
  if (!id || typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
    return res.status(400).json({
      error: '无效的规则ID',
      message: '请提供有效的MongoDB ObjectId',
    });
  }
  
  next();
};

/**
 * 验证规则执行参数的中间件
 */
export const validateRuleExecution = (req: Request, res: Response, next: NextFunction) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({
      error: '无效的执行数据',
      message: '请提供有效的执行上下文数据',
    });
  }
  
  next();
};

export default validateRule;