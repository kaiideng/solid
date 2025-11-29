import { Rule, Node, Connection, RuleVersion } from '../models/Rule';
import { generateRuleExpression, safeExecute, deepClone, validateRuleStructure } from '../utils/helpers';
import { redisService } from './redisService';
import { UserAction } from '../models/UserAction';
import { CustomError } from '../middleware/errorHandler';

interface RuleExecutionContext {
  [key: string]: any;
}

interface ExecutionResult {
  success: boolean;
  result?: any;
  error?: string;
  executionTime?: number;
  nodeExecutionCount?: Record<string, number>;
}

class RuleEngineService {
  /**
   * 执行规则
   */
  public async executeRule(ruleId: string, context: RuleExecutionContext, userId?: string): Promise<ExecutionResult> {
    try {
      // 尝试从缓存获取规则
      const cacheKey = `rule:${ruleId}`;
      let rule = await redisService.get<Rule>(cacheKey);
      
      // 如果缓存中没有，从数据库获取
      if (!rule) {
        rule = await Rule.findById(ruleId).select('-__v');
        if (!rule) {
          throw new CustomError('规则不存在', 404);
        }
        
        // 缓存规则（5分钟）
        await redisService.set(cacheKey, rule, 300);
      }

      // 验证规则结构
      const validationResult = validateRuleStructure(rule.nodes, rule.connections);
      if (!validationResult.isValid) {
        throw new CustomError(`规则结构验证失败: ${validationResult.errors.join(', ')}`, 400);
      }

      // 记录执行开始时间
      const startTime = Date.now();
      
      // 生成可执行的规则表达式
      const ruleExpression = generateRuleExpression(rule.nodes, rule.connections);
      
      // 克隆上下文以避免修改原始数据
      const executionContext = deepClone(context);
      
      // 安全执行规则
      const result = await safeExecute(ruleExpression, executionContext);
      
      // 计算执行时间
      const executionTime = Date.now() - startTime;
      
      // 记录执行日志
      if (userId) {
        await this.logRuleExecution(ruleId, userId, result, executionContext);
      }
      
      return {
        success: true,
        result: executionContext, // 返回修改后的上下文
        executionTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '规则执行失败',
      };
    }
  }

  /**
   * 批量执行规则
   */
  public async executeRules(ruleIds: string[], context: RuleExecutionContext, userId?: string): Promise<Record<string, ExecutionResult>> {
    const results: Record<string, ExecutionResult> = {};
    
    for (const ruleId of ruleIds) {
      results[ruleId] = await this.executeRule(ruleId, context, userId);
    }
    
    return results;
  }

  /**
   * 预览规则执行
   */
  public async previewRuleExecution(nodes: Node[], connections: Connection[], context: RuleExecutionContext): Promise<ExecutionResult> {
    try {
      // 验证规则结构
      const validationResult = validateRuleStructure(nodes, connections);
      if (!validationResult.isValid) {
        throw new CustomError(`规则结构验证失败: ${validationResult.errors.join(', ')}`, 400);
      }

      // 生成并执行规则表达式
      const ruleExpression = generateRuleExpression(nodes, connections);
      const executionContext = deepClone(context);
      const result = await safeExecute(ruleExpression, executionContext);
      
      return {
        success: true,
        result: executionContext,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '预览执行失败',
      };
    }
  }

  /**
   * 导出规则为JSON
   */
  public async exportRule(ruleId: string): Promise<any> {
    const rule = await Rule.findById(ruleId).select('-__v -createdAt -updatedAt');
    if (!rule) {
      throw new CustomError('规则不存在', 404);
    }

    // 构建导出对象
    return {
      id: rule._id,
      name: rule.name,
      description: rule.description,
      nodes: rule.nodes,
      connections: rule.connections,
      version: rule.version,
      exportedAt: new Date().toISOString(),
    };
  }

  /**
   * 导入规则
   */
  public async importRule(ruleData: any, userId: string): Promise<Rule> {
    // 验证导入的数据
    if (!ruleData.name || !ruleData.nodes || !ruleData.connections) {
      throw new CustomError('无效的规则数据', 400);
    }

    // 验证规则结构
    const validationResult = validateRuleStructure(ruleData.nodes, ruleData.connections);
    if (!validationResult.isValid) {
      throw new CustomError(`规则结构验证失败: ${validationResult.errors.join(', ')}`, 400);
    }

    // 创建新规则
    const newRule = new Rule({
      name: ruleData.name,
      description: ruleData.description || '',
      nodes: ruleData.nodes,
      connections: ruleData.connections,
      createdBy: userId,
      updatedBy: userId,
    });

    await newRule.save();
    
    // 记录导入操作
    await this.logUserAction(userId, 'import', 'rule', newRule._id.toString());
    
    return newRule;
  }

  /**
   * 创建规则版本
   */
  public async createRuleVersion(ruleId: string, userId: string, versionName: string): Promise<RuleVersion> {
    const rule = await Rule.findById(ruleId);
    if (!rule) {
      throw new CustomError('规则不存在', 404);
    }

    // 创建版本记录
    const version = new RuleVersion({
      ruleId: rule._id,
      name: versionName || `版本 ${rule.version}`,
      version: rule.version,
      nodes: deepClone(rule.nodes),
      connections: deepClone(rule.connections),
      createdBy: userId,
    });

    await version.save();
    
    // 记录版本创建操作
    await this.logUserAction(userId, 'create_version', 'rule', ruleId);
    
    return version;
  }

  /**
   * 从版本恢复规则
   */
  public async restoreFromVersion(ruleId: string, versionId: string, userId: string): Promise<Rule> {
    const rule = await Rule.findById(ruleId);
    if (!rule) {
      throw new CustomError('规则不存在', 404);
    }

    const version = await RuleVersion.findById(versionId);
    if (!version || version.ruleId.toString() !== ruleId) {
      throw new CustomError('版本不存在', 404);
    }

    // 恢复版本数据
    rule.nodes = deepClone(version.nodes);
    rule.connections = deepClone(version.connections);
    rule.version += 1;
    rule.updatedBy = userId;
    rule.updatedAt = new Date();

    await rule.save();
    
    // 清除缓存
    await redisService.del(`rule:${ruleId}`);
    
    // 记录恢复操作
    await this.logUserAction(userId, 'restore_version', 'rule', ruleId);
    
    return rule;
  }

  /**
   * 克隆规则
   */
  public async cloneRule(ruleId: string, userId: string, newName?: string): Promise<Rule> {
    const rule = await Rule.findById(ruleId);
    if (!rule) {
      throw new CustomError('规则不存在', 404);
    }

    // 创建克隆的规则
    const clonedRule = new Rule({
      name: newName || `${rule.name} (克隆)`,
      description: rule.description,
      nodes: deepClone(rule.nodes),
      connections: deepClone(rule.connections),
      createdBy: userId,
      updatedBy: userId,
    });

    await clonedRule.save();
    
    // 记录克隆操作
    await this.logUserAction(userId, 'clone', 'rule', ruleId, clonedRule._id.toString());
    
    return clonedRule;
  }

  /**
   * 分析规则复杂度
   */
  public analyzeRuleComplexity(nodes: Node[], connections: Connection[]): {
    nodeCount: number;
    connectionCount: number;
    depth: number;
    complexity: 'low' | 'medium' | 'high';
  } {
    const nodeCount = nodes.length;
    const connectionCount = connections.length;
    
    // 计算规则深度（简化版，基于最长路径）
    let depth = this.calculateRuleDepth(nodes, connections);
    
    // 确定复杂度等级
    let complexity: 'low' | 'medium' | 'high' = 'low';
    
    if (nodeCount > 50 || connectionCount > 100 || depth > 10) {
      complexity = 'high';
    } else if (nodeCount > 20 || connectionCount > 40 || depth > 5) {
      complexity = 'medium';
    }
    
    return {
      nodeCount,
      connectionCount,
      depth,
      complexity,
    };
  }

  /**
   * 计算规则深度
   */
  private calculateRuleDepth(nodes: Node[], connections: Connection[]): number {
    // 找到开始节点
    const startNode = nodes.find(n => n.type === 'start');
    if (!startNode) return 0;
    
    // 使用DFS计算最大深度
    const visited = new Set<string>();
    const maxDepth = [0];
    
    this.dfs(startNode.id, 1, visited, connections, maxDepth);
    
    return maxDepth[0];
  }

  /**
   * DFS辅助函数
   */
  private dfs(nodeId: string, currentDepth: number, visited: Set<string>, connections: Connection[], maxDepth: number[]): void {
    if (currentDepth > maxDepth[0]) {
      maxDepth[0] = currentDepth;
    }
    
    visited.add(nodeId);
    
    // 查找所有从当前节点出发的连接
    const outgoingConnections = connections.filter(c => c.source === nodeId);
    
    for (const conn of outgoingConnections) {
      if (!visited.has(conn.targetId)) {
      this.dfs(conn.targetId, currentDepth + 1, visited, connections, maxDepth);
      }
    }
    
    visited.delete(nodeId);
  }

  /**
   * 记录规则执行日志
   */
  private async logRuleExecution(ruleId: string, userId: string, result: boolean, context: any): Promise<void> {
    try {
      await UserAction.create({
        userId,
        action: 'execute_rule',
        resourceType: 'rule',
        resourceId: ruleId,
        details: {
          success: result,
          contextSample: this.sanitizeContext(context),
        },
      });
    } catch (error) {
      console.error('记录规则执行日志失败:', error);
    }
  }

  /**
   * 记录用户操作
   */
  private async logUserAction(userId: string, action: string, resourceType: string, resourceId: string, targetId?: string): Promise<void> {
    try {
      const actionRecord = {
        userId,
        action,
        resourceType,
        resourceId,
      };
      
      if (targetId) {
        (actionRecord as any).targetId = targetId;
      }
      
      await UserAction.create(actionRecord);
    } catch (error) {
      console.error('记录用户操作失败:', error);
    }
  }

  /**
   * 清理上下文，避免记录敏感信息
   */
  private sanitizeContext(context: any): any {
    const sensitiveFields = ['password', 'token', 'secret', 'key'];
    const sanitized: any = {};
    
    for (const [key, value] of Object.entries(context)) {
      // 检查是否是敏感字段
      const isSensitive = sensitiveFields.some(field => 
        key.toLowerCase().includes(field)
      );
      
      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        // 递归清理嵌套对象
        sanitized[key] = this.sanitizeContext(value);
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }

  /**
   * 批量更新规则状态
   */
  public async batchUpdateRuleStatus(ruleIds: string[], status: 'active' | 'inactive', userId: string): Promise<number> {
    const result = await Rule.updateMany(
      { _id: { $in: ruleIds } },
      { $set: { status, updatedBy: userId, updatedAt: new Date() } }
    );
    
    // 清除缓存
    for (const ruleId of ruleIds) {
      await redisService.del(`rule:${ruleId}`);
    }
    
    return result.nModified;
  }
}

// 导出单例实例
export const ruleEngineService = new RuleEngineService();