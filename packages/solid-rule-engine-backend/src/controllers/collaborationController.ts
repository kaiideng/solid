import { Request, Response } from 'express';
import UserAction from '../models/UserAction';
import User from '../models/User';
import Rule from '../models/Rule';
import { NotFoundError, BadRequestError, UnauthorizedError, InternalServerError } from '../middleware/errorHandler';
import redisClient from '../config/redis';

// 定义请求的用户信息接口
interface AuthenticatedRequest extends Request {
  user?: any;
}

// 定义协作会话接口
interface CollaborationSession {
  sessionId: string;
  ruleId: string;
  users: string[];
  startTime: Date;
  lastActive: Date;
}

/**
 * 协作控制器
 */
const collaborationController = {
  /**
   * 创建协作会话
   */
  createSession: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { ruleId } = req.body;
      
      // 验证规则是否存在
      const rule = await Rule.findById(ruleId);
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 生成会话ID
      const sessionId = `session_${Date.now()}_${req.user._id}`;
      
      // 创建会话对象
      const session: CollaborationSession = {
        sessionId,
        ruleId,
        users: [req.user._id.toString()],
        startTime: new Date(),
        lastActive: new Date(),
      };
      
      // 存储会话到Redis
      await redisClient.set(
        `collaboration:session:${sessionId}`,
        JSON.stringify(session),
        3600 // 1小时过期
      );
      
      // 将规则ID与会话关联
      await redisClient.sadd(`collaboration:rule:${ruleId}:sessions`, sessionId);
      
      // 记录用户在线状态
      await redisClient.sadd(`collaboration:session:${sessionId}:users`, req.user._id.toString());
      
      // 更新用户在线状态
      await User.findByIdAndUpdate(req.user._id, { isOnline: true });
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'JOIN_COLLABORATION', { ruleId, sessionId });
      
      res.status(201).json({
        message: '协作会话创建成功',
        session,
      });
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('创建协作会话失败');
    }
  },
  
  /**
   * 获取会话详情
   */
  getSession: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { sessionId } = req.params;
      
      // 从Redis获取会话
      const sessionData = await redisClient.get(`collaboration:session:${sessionId}`);
      if (!sessionData) {
        throw new NotFoundError('会话不存在或已过期');
      }
      
      const session: CollaborationSession = JSON.parse(sessionData);
      
      // 获取会话中的用户详情
      const userIds = session.users;
      const users = await User.find({ _id: { $in: userIds } })
        .select('name email color isOnline')
        .lean();
      
      // 更新会话活跃时间
      session.lastActive = new Date();
      await redisClient.set(
        `collaboration:session:${sessionId}`,
        JSON.stringify(session),
        3600
      );
      
      res.status(200).json({
        session,
        users,
      });
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取会话详情失败');
    }
  },
  
  /**
   * 结束协作会话
   */
  endSession: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { sessionId } = req.params;
      
      // 从Redis获取会话
      const sessionData = await redisClient.get(`collaboration:session:${sessionId}`);
      if (!sessionData) {
        throw new NotFoundError('会话不存在或已过期');
      }
      
      const session: CollaborationSession = JSON.parse(sessionData);
      
      // 检查用户是否有权限结束会话
      if (session.users[0] !== req.user._id.toString()) {
        throw new UnauthorizedError('只有会话创建者可以结束会话');
      }
      
      // 删除会话相关数据
      await redisClient.del(`collaboration:session:${sessionId}`);
      await redisClient.srem(`collaboration:rule:${session.ruleId}:sessions`, sessionId);
      await redisClient.del(`collaboration:session:${sessionId}:users`);
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'END_COLLABORATION', { ruleId: session.ruleId, sessionId });
      
      res.status(200).json({
        message: '协作会话已结束',
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof UnauthorizedError) throw error;
      throw new InternalServerError('结束协作会话失败');
    }
  },
  
  /**
   * 获取操作历史
   */
  getActionHistory: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { page = 1, limit = 50, ruleId, userId, actionType, startDate, endDate } = req.query;
      
      const query: any = {};
      
      // 添加过滤条件
      if (ruleId) query.ruleId = ruleId;
      if (userId) query.userId = userId;
      if (actionType) query.actionType = actionType;
      if (startDate) query.createdAt = { $gte: new Date(startDate as string) };
      if (endDate) {
        query.createdAt = query.createdAt || {};
        query.createdAt.$lte = new Date(endDate as string);
      }
      
      // 获取总数
      const total = await UserAction.countDocuments(query);
      
      // 查询操作历史
      const actions = await UserAction.find(query)
        .sort({ createdAt: -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit))
        .populate('userId', 'name email color')
        .lean();
      
      res.status(200).json({
        data: actions,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      throw new InternalServerError('获取操作历史失败');
    }
  },
  
  /**
   * 获取特定规则的操作历史
   */
  getRuleActionHistory: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { ruleId } = req.params;
      const { page = 1, limit = 50, userId, actionType } = req.query;
      
      // 验证规则是否存在
      const rule = await Rule.findById(ruleId);
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      const query: any = { ruleId };
      
      // 添加过滤条件
      if (userId) query.userId = userId;
      if (actionType) query.actionType = actionType;
      
      // 获取总数
      const total = await UserAction.countDocuments(query);
      
      // 查询操作历史
      const actions = await UserAction.find(query)
        .sort({ createdAt: -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit))
        .populate('userId', 'name email color')
        .lean();
      
      res.status(200).json({
        data: actions,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取规则操作历史失败');
    }
  },
  
  /**
   * 清空操作历史
   */
  clearHistory: async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 检查管理员权限
      if (!req.user.roles || !req.user.roles.includes('admin')) {
        throw new UnauthorizedError('需要管理员权限');
      }
      
      const { ruleId, beforeDate } = req.query;
      const query: any = {};
      
      if (ruleId) query.ruleId = ruleId;
      if (beforeDate) query.createdAt = { $lte: new Date(beforeDate as string) };
      
      // 删除操作历史
      const result = await UserAction.deleteMany(query);
      
      res.status(200).json({
        message: '操作历史已清空',
        deletedCount: result.deletedCount,
      });
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new InternalServerError('清空操作历史失败');
    }
  },
  
  /**
   * 获取当前规则的在线用户
   */
  getPresenceUsers: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { ruleId } = req.params;
      
      // 验证规则是否存在
      const rule = await Rule.findById(ruleId);
      if (!rule) {
        throw new NotFoundError('规则不存在');
      }
      
      // 获取规则相关的所有会话
      const sessions = await redisClient.smembers(`collaboration:rule:${ruleId}:sessions`);
      
      // 收集所有在线用户ID
      const allUserIds = new Set<string>();
      for (const sessionId of sessions) {
        const userIds = await redisClient.smembers(`collaboration:session:${sessionId}:users`);
        userIds.forEach(id => allUserIds.add(id));
      }
      
      // 获取用户详情
      const users = await User.find({ _id: { $in: Array.from(allUserIds) } })
        .select('name email color isOnline')
        .lean();
      
      res.status(200).json(users);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取在线用户失败');
    }
  },
  
  /**
   * 获取活跃锁定
   */
  getActiveLocks: async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 获取所有锁定键
      const lockKeys = await redisClient.keys('collaboration:lock:*');
      
      const locks: any[] = [];
      
      // 获取每个锁定的详细信息
      for (const key of lockKeys) {
        const lockData = await redisClient.get(key);
        if (lockData) {
          locks.push(JSON.parse(lockData));
        }
      }
      
      res.status(200).json(locks);
    } catch (error) {
      throw new InternalServerError('获取活跃锁定失败');
    }
  },
  
  /**
   * 获取锁定
   */
  acquireLock: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { ruleId, elementId, elementType } = req.body;
      
      if (!ruleId || !elementId || !elementType) {
        throw new BadRequestError('缺少必要的锁定参数');
      }
      
      const lockId = `lock_${ruleId}_${elementType}_${elementId}`;
      const lockKey = `collaboration:lock:${lockId}`;
      
      // 检查锁定是否已存在
      const existingLock = await redisClient.get(lockKey);
      if (existingLock) {
        const lockData = JSON.parse(existingLock);
        if (lockData.userId !== req.user._id.toString()) {
          throw new BadRequestError('元素已被锁定');
        }
      }
      
      // 创建锁定
      const lockData = {
        lockId,
        ruleId,
        elementId,
        elementType,
        userId: req.user._id.toString(),
        userName: req.user.name,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000), // 5分钟过期
      };
      
      await redisClient.set(lockKey, JSON.stringify(lockData), 300);
      
      res.status(200).json({
        message: '锁定成功',
        lock: lockData,
      });
    } catch (error) {
      if (error instanceof BadRequestError) throw error;
      throw new InternalServerError('获取锁定失败');
    }
  },
  
  /**
   * 释放锁定
   */
  releaseLock: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { lockId } = req.params;
      const lockKey = `collaboration:lock:${lockId}`;
      
      // 获取锁定信息
      const lockData = await redisClient.get(lockKey);
      if (!lockData) {
        throw new NotFoundError('锁定不存在或已过期');
      }
      
      const lock = JSON.parse(lockData);
      
      // 检查是否为锁定所有者
      if (lock.userId !== req.user._id.toString()) {
        throw new UnauthorizedError('只能释放自己的锁定');
      }
      
      // 删除锁定
      await redisClient.del(lockKey);
      
      res.status(200).json({
        message: '锁定已释放',
      });
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof UnauthorizedError) throw error;
      throw new InternalServerError('释放锁定失败');
    }
  },
};

export default collaborationController;