import { Request, Response } from 'express';
import Rule from '../models/Rule';
import RuleVersion from '../models/RuleVersion';
import UserAction from '../models/UserAction';
import { NotFoundError, BadRequestError, InternalServerError } from '../middleware/errorHandler';
import redisClient from '../config/redis';

// 定义请求的用户信息接口
interface AuthenticatedRequest extends Request {
  user?: any;
}

/**
 * 规则控制器
 */
const ruleController = {
  /**
   * 获取所有规则
   */
  getAllRules: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { page = 1, limit = 20, search = '', sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
      
      const query: any = {};
      
      // 添加搜索条件
      if (search) {
        query.$or = [
          { name: { $regex: search as string, $options: 'i' } },
          { description: { $regex: search as string, $options: 'i' } },
        ];
      }
      
      // 获取总数
      const total = await Rule.countDocuments(query);
      
      // 查询规则
      const rules = await Rule.find(query)
        .sort({ [sortBy as string]: sortOrder === 'asc' ? 1 : -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit))
        .populate('creator', 'name email color')
        .lean();
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'VIEW_RULES', { page, limit, search });
      
      res.status(200).json({
        data: rules,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      throw new InternalServerError('获取规则列表失败');
    }
  },
  
  /**
   * 获取单个规则
   */
  getRuleById: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      
      // 尝试从缓存获取
      const cachedRule = await redisClient.get(`rule:${id}`);
      if (cachedRule) {
        return res.status(200).json(JSON.parse(cachedRule));
      }
      
      // 查询数据库
      const rule = await Rule.findById(id)
        .populate('creator', 'name email color')
        .lean();
      
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 缓存规则（5分钟）
      await redisClient.set(`rule:${id}`, JSON.stringify(rule), 300);
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'VIEW_RULE', { ruleId: id });
      
      res.status(200).json(rule);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取规则详情失败');
    }
  },
  
  /**
   * 创建规则
   */
  createRule: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ruleData = req.body;
      
      // 设置创建者信息
      ruleData.creator = req.user._id;
      ruleData.createdAt = new Date();
      ruleData.updatedAt = new Date();
      
      // 生成规则表达式
      ruleData.expression = generateRuleExpression(ruleData.nodes, ruleData.connections);
      
      // 创建规则
      const rule = await Rule.create(ruleData);
      
      // 创建初始版本
      await RuleVersion.create({
        ruleId: rule._id,
        version: '1.0.0',
        branch: 'main',
        nodes: ruleData.nodes,
        connections: ruleData.connections,
        expression: ruleData.expression,
        createdBy: req.user._id,
      });
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'CREATE_RULE', { ruleId: rule._id });
      
      res.status(201).json(rule);
    } catch (error) {
      if (error.name === 'ValidationError') {
        throw new BadRequestError('规则验证失败', error.errors);
      }
      throw new InternalServerError('创建规则失败');
    }
  },
  
  /**
   * 更新规则
   */
  updateRule: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      // 更新时间戳
      updateData.updatedAt = new Date();
      
      // 重新生成规则表达式
      if (updateData.nodes && updateData.connections) {
        updateData.expression = generateRuleExpression(updateData.nodes, updateData.connections);
      }
      
      // 更新规则
      const rule = await Rule.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      }).lean();
      
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 清除缓存
      await redisClient.del(`rule:${id}`);
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'UPDATE_RULE', { ruleId: id, changes: Object.keys(updateData) });
      
      res.status(200).json(rule);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      if (error.name === 'ValidationError') {
        throw new BadRequestError('规则验证失败', error.errors);
      }
      throw new InternalServerError('更新规则失败');
    }
  },
  
  /**
   * 删除规则
   */
  deleteRule: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      
      // 删除规则
      const rule = await Rule.findByIdAndDelete(id);
      
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 删除相关缓存
      await redisClient.del(`rule:${id}`);
      
      // 删除相关版本记录
      await RuleVersion.deleteMany({ ruleId: id });
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'DELETE_RULE', { ruleId: id });
      
      res.status(200).json({
        message: '规则已成功删除',
      });
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('删除规则失败');
    }
  },
  
  /**
   * 执行规则
   */
  executeRule: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const contextData = req.body;
      
      // 获取规则
      const rule = await Rule.findById(id).lean();
      
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      try {
        // 执行规则表达式
        const result = executeExpression(rule.expression, contextData);
        
        // 记录执行日志
        await UserAction.logAction(req.user._id, 'EXECUTE_RULE', {
          ruleId: id,
          context: Object.keys(contextData),
          result,
        });
        
        res.status(200).json({
          success: true,
          result,
          ruleId: id,
          ruleName: rule.name,
        });
      } catch (executionError) {
        // 记录执行错误
        await UserAction.logAction(req.user._id, 'RULE_EXECUTION_ERROR', {
          ruleId: id,
          error: executionError.message,
        });
        
        throw new BadRequestError('规则执行失败', { error: executionError.message });
      }
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof BadRequestError) throw error;
      throw new InternalServerError('执行规则失败');
    }
  },
  
  /**
   * 获取规则版本历史
   */
  getRuleVersions: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      
      // 验证规则是否存在
      const rule = await Rule.findById(id);
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 获取版本历史
      const versions = await RuleVersion.find({ ruleId: id })
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email')
        .lean();
      
      res.status(200).json(versions);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取版本历史失败');
    }
  },
  
  /**
   * 创建规则版本
   */
  createRuleVersion: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { nodes, connections, branch = 'main' } = req.body;
      
      // 获取规则
      const rule = await Rule.findById(id);
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 生成新版本号
      const lastVersion = await RuleVersion.findOne({ ruleId: id, branch })
        .sort({ createdAt: -1 })
        .lean();
      
      const newVersion = generateVersionNumber(lastVersion?.version || '0.0.0');
      const expression = generateRuleExpression(nodes, connections);
      
      // 创建版本
      const version = await RuleVersion.create({
        ruleId: id,
        version: newVersion,
        branch,
        nodes,
        connections,
        expression,
        createdBy: req.user._id,
      });
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'CREATE_VERSION', {
        ruleId: id,
        version: newVersion,
        branch,
      });
      
      res.status(201).json(version);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('创建版本失败');
    }
  },
};

/**
 * 生成规则表达式
 */
function generateRuleExpression(nodes: any[], connections: any[]): string {
  try {
    // 简单实现，实际应用中需要更复杂的逻辑
    const startNode = nodes.find(n => n.type === 'start');
    if (!startNode) return '// 缺少开始节点';
    
    let expression = 'function executeRule(context) {\n';
    expression += '  try {\n';
    
    // 处理条件节点
    nodes.filter(n => n.type === 'condition').forEach(node => {
      if (node.config) {
        const { property, operator, value } = node.config;
        expression += `    const ${node.id} = context.${property} ${operator} ${JSON.stringify(value)};\n`;
      }
    });
    
    expression += '    return true;\n';
    expression += '  } catch (error) {\n';
    expression += '    console.error("Rule execution error:", error);\n';
    expression += '    return false;\n';
    expression += '  }\n';
    expression += '}\n';
    
    return expression;
  } catch (error) {
    return `// 生成表达式失败: ${error.message}`;
  }
}

/**
 * 执行规则表达式
 */
function executeExpression(expression: string, context: any): any {
  // 创建安全的执行环境
  const sandbox = {
    context,
    console: { log: () => {}, error: () => {} },
  };
  
  // 使用Function构造器执行表达式
  const fn = new Function('context', 'console', expression + '\nreturn executeRule(context);');
  return fn(context, sandbox.console);
}

/**
 * 生成新版本号
 */
function generateVersionNumber(lastVersion: string): string {
  const parts = lastVersion.split('.').map(Number);
  parts[2] += 1;
  
  if (parts[2] >= 100) {
    parts[2] = 0;
    parts[1] += 1;
  }
  
  if (parts[1] >= 100) {
    parts[1] = 0;
    parts[0] += 1;
  }
  
  return parts.join('.');
}

export default ruleController;