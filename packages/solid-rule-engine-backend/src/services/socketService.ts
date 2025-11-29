import { Server as HttpServer } from 'http';
import { Server as SocketServer, Socket } from 'socket.io';
import User from '../models/User';
import UserAction from '../models/UserAction';
import redisClient from '../config/redis';
import jwt from 'jsonwebtoken';
import config from '../config/config';

// 定义用户信息接口
interface UserInfo {
  userId: string;
  name: string;
  email: string;
  color: string;
  roles: string[];
}

// 定义Socket数据接口
interface SocketData {
  user: UserInfo;
  sessionId?: string;
  ruleId?: string;
}

// 定义操作数据接口
interface OperationData {
  operation: string;
  ruleId: string;
  data: any;
  timestamp: number;
}

class SocketService {
  private io: SocketServer;
  private activeUsers: Map<string, Socket>; // userId -> socket
  private userSessions: Map<string, string[]>; // userId -> [sessionIds]

  constructor() {
    this.activeUsers = new Map();
    this.userSessions = new Map();
  }

  /**
   * 初始化Socket.IO服务
   */
  public init(server: HttpServer): void {
    this.io = new SocketServer(server, {
      cors: {
        origin: config.cors.allowedOrigins || ['http://localhost:3000', 'http://localhost:5173'],
        methods: ['GET', 'POST'],
        credentials: true,
      },
      pingTimeout: 30000,
      pingInterval: 25000,
    });

    this.setupEventHandlers();
    console.log('✓ Socket.IO服务已初始化');
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    this.io.use(this.authenticateSocket.bind(this));

    this.io.on('connection', (socket: Socket) => {
      console.log(`新的连接: ${socket.id}`);

      // 用户连接事件
      this.handleUserConnect(socket);

      // 加入协作会话
      socket.on('join-session', this.handleJoinSession.bind(this, socket));

      // 离开协作会话
      socket.on('leave-session', this.handleLeaveSession.bind(this, socket));

      // 节点操作事件
      socket.on('node-operation', this.handleNodeOperation.bind(this, socket));

      // 连接操作事件
      socket.on('connection-operation', this.handleConnectionOperation.bind(this, socket));

      // 规则保存事件
      socket.on('rule-save', this.handleRuleSave.bind(this, socket));

      // 用户光标移动
      socket.on('cursor-move', this.handleCursorMove.bind(this, socket));

      // 锁定元素
      socket.on('lock-element', this.handleLockElement.bind(this, socket));

      // 解锁元素
      socket.on('unlock-element', this.handleUnlockElement.bind(this, socket));

      // 用户在线状态更新
      socket.on('update-presence', this.handleUpdatePresence.bind(this, socket));

      // 断开连接
      socket.on('disconnect', this.handleDisconnect.bind(this, socket));
    });
  }

  /**
   * 认证Socket连接
   */
  private async authenticateSocket(socket: Socket, next: (err?: Error) => void): Promise<void> {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('未提供认证令牌'));
      }

      // 验证JWT令牌
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
      
      // 查找用户
      const user = await User.findById(decoded.userId).select('-password');
      if (!user) {
        return next(new Error('用户不存在'));
      }

      // 更新用户在线状态
      user.isOnline = true;
      await user.save();

      // 存储用户信息到socket
      (socket.data as SocketData).user = {
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        color: user.color,
        roles: user.roles || ['user'],
      };

      next();
    } catch (error) {
      next(error as Error);
    }
  }

  /**
   * 处理用户连接
   */
  private handleUserConnect(socket: Socket): void {
    const { user } = socket.data as SocketData;
    
    // 记录活跃用户
    this.activeUsers.set(user.userId, socket);
    
    // 更新Redis中的用户状态
    redisClient.set(`user:online:${user.userId}`, '1', 3600);
    
    // 广播用户上线通知
    socket.broadcast.emit('user-connected', {
      userId: user.userId,
      name: user.name,
      color: user.color,
      timestamp: Date.now(),
    });
    
    console.log(`用户上线: ${user.name} (${user.userId})`);
  }

  /**
   * 处理加入协作会话
   */
  private async handleJoinSession(socket: Socket, data: { sessionId: string; ruleId: string }): Promise<void> {
    const { user } = socket.data as SocketData;
    const { sessionId, ruleId } = data;
    
    try {
      // 更新socket数据
      (socket.data as SocketData).sessionId = sessionId;
      (socket.data as SocketData).ruleId = ruleId;
      
      // 加入房间
      socket.join(sessionId);
      socket.join(`rule:${ruleId}`);
      
      // 更新会话用户列表
      await redisClient.sadd(`collaboration:session:${sessionId}:users`, user.userId);
      
      // 更新用户会话记录
      if (!this.userSessions.has(user.userId)) {
        this.userSessions.set(user.userId, []);
      }
      this.userSessions.get(user.userId)?.push(sessionId);
      
      // 获取会话中的所有用户
      const userIds = await redisClient.smembers(`collaboration:session:${sessionId}:users`);
      const sessionUsers = await User.find({ _id: { $in: userIds } })
        .select('name email color')
        .lean();
      
      // 通知其他用户有新用户加入
      socket.to(sessionId).emit('user-joined', {
        userId: user.userId,
        name: user.name,
        color: user.color,
        timestamp: Date.now(),
      });
      
      // 通知当前用户会话信息
      socket.emit('session-joined', {
        sessionId,
        ruleId,
        users: sessionUsers,
      });
      
      // 记录操作
      await UserAction.logAction(user.userId, 'JOIN_SESSION', { sessionId, ruleId });
      
    } catch (error) {
      socket.emit('error', { message: '加入会话失败' });
    }
  }

  /**
   * 处理离开协作会话
   */
  private async handleLeaveSession(socket: Socket): Promise<void> {
    const { user, sessionId, ruleId } = socket.data as SocketData;
    
    if (!sessionId || !ruleId) return;
    
    try {
      // 离开房间
      socket.leave(sessionId);
      socket.leave(`rule:${ruleId}`);
      
      // 从Redis中移除用户
      await redisClient.srem(`collaboration:session:${sessionId}:users`, user.userId);
      
      // 清除用户会话记录
      const sessions = this.userSessions.get(user.userId);
      if (sessions) {
        const index = sessions.indexOf(sessionId);
        if (index > -1) sessions.splice(index, 1);
      }
      
      // 通知其他用户
      socket.to(sessionId).emit('user-left', {
        userId: user.userId,
        name: user.name,
        timestamp: Date.now(),
      });
      
      // 清除用户持有的所有锁定
      await this.releaseUserLocks(user.userId, ruleId);
      
      // 记录操作
      await UserAction.logAction(user.userId, 'LEAVE_SESSION', { sessionId, ruleId });
      
    } catch (error) {
      console.error('离开会话失败:', error);
    }
  }

  /**
   * 处理节点操作
   */
  private async handleNodeOperation(socket: Socket, data: OperationData): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return;
    
    try {
      // 添加操作元数据
      const operationData = {
        ...data,
        userId: user.userId,
        userName: user.name,
        userColor: user.color,
      };
      
      // 广播操作到会话中的其他用户
      socket.to(sessionId).emit('node-operation', operationData);
      
      // 记录操作历史
      await UserAction.logAction(user.userId, `NODE_${data.operation.toUpperCase()}`, {
        ruleId: data.ruleId,
        nodeId: data.data?.id,
        operation: data.operation,
      });
      
    } catch (error) {
      console.error('处理节点操作失败:', error);
    }
  }

  /**
   * 处理连接操作
   */
  private async handleConnectionOperation(socket: Socket, data: OperationData): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return;
    
    try {
      // 添加操作元数据
      const operationData = {
        ...data,
        userId: user.userId,
        userName: user.name,
        userColor: user.color,
      };
      
      // 广播操作到会话中的其他用户
      socket.to(sessionId).emit('connection-operation', operationData);
      
      // 记录操作历史
      await UserAction.logAction(user.userId, `CONNECTION_${data.operation.toUpperCase()}`, {
        ruleId: data.ruleId,
        connectionId: data.data?.id,
        operation: data.operation,
      });
      
    } catch (error) {
      console.error('处理连接操作失败:', error);
    }
  }

  /**
   * 处理规则保存
   */
  private async handleRuleSave(socket: Socket, data: { ruleId: string; ruleData: any }): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return;
    
    try {
      // 广播保存事件
      socket.to(sessionId).emit('rule-saved', {
        ruleId: data.ruleId,
        savedBy: user.name,
        timestamp: Date.now(),
      });
      
      // 记录操作历史
      await UserAction.logAction(user.userId, 'RULE_SAVE', {
        ruleId: data.ruleId,
      });
      
    } catch (error) {
      console.error('处理规则保存失败:', error);
    }
  }

  /**
   * 处理光标移动
   */
  private handleCursorMove(socket: Socket, data: { ruleId: string; position: { x: number; y: number } }): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return Promise.resolve();
    
    // 广播光标位置
    socket.to(sessionId).emit('cursor-move', {
      userId: user.userId,
      name: user.name,
      color: user.color,
      position: data.position,
      timestamp: Date.now(),
    });
    
    return Promise.resolve();
  }

  /**
   * 处理锁定元素
   */
  private async handleLockElement(socket: Socket, data: { ruleId: string; elementId: string; elementType: string }): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return;
    
    try {
      const lockId = `lock_${data.ruleId}_${data.elementType}_${data.elementId}`;
      const lockKey = `collaboration:lock:${lockId}`;
      
      // 检查锁定是否已存在
      const existingLock = await redisClient.get(lockKey);
      if (existingLock) {
        socket.emit('lock-failed', {
          elementId: data.elementId,
          reason: '已被锁定',
        });
        return;
      }
      
      // 创建锁定
      const lockData = {
        lockId,
        ruleId: data.ruleId,
        elementId: data.elementId,
        elementType: data.elementType,
        userId: user.userId,
        userName: user.name,
        acquiredAt: new Date(),
      };
      
      await redisClient.set(lockKey, JSON.stringify(lockData), 300);
      
      // 广播锁定事件
      this.io.to(sessionId).emit('element-locked', lockData);
      
    } catch (error) {
      socket.emit('lock-failed', {
        elementId: data.elementId,
        reason: '锁定失败',
      });
    }
  }

  /**
   * 处理解锁元素
   */
  private async handleUnlockElement(socket: Socket, data: { ruleId: string; elementId: string; elementType: string }): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return;
    
    try {
      const lockId = `lock_${data.ruleId}_${data.elementType}_${data.elementId}`;
      const lockKey = `collaboration:lock:${lockId}`;
      
      // 获取锁定信息
      const lockData = await redisClient.get(lockKey);
      if (!lockData) {
        return;
      }
      
      const lock = JSON.parse(lockData);
      
      // 检查是否为锁定所有者
      if (lock.userId !== user.userId) {
        socket.emit('unlock-failed', {
          elementId: data.elementId,
          reason: '无权限解锁',
        });
        return;
      }
      
      // 删除锁定
      await redisClient.del(lockKey);
      
      // 广播解锁事件
      this.io.to(sessionId).emit('element-unlocked', {
        ruleId: data.ruleId,
        elementId: data.elementId,
        elementType: data.elementType,
      });
      
    } catch (error) {
      console.error('处理解锁失败:', error);
    }
  }

  /**
   * 处理用户在线状态更新
   */
  private handleUpdatePresence(socket: Socket, data: { isActive: boolean }): Promise<void> {
    const { user, sessionId } = socket.data as SocketData;
    
    if (!sessionId) return Promise.resolve();
    
    // 广播在线状态
    socket.to(sessionId).emit('user-presence-updated', {
      userId: user.userId,
      isActive: data.isActive,
      timestamp: Date.now(),
    });
    
    return Promise.resolve();
  }

  /**
   * 处理断开连接
   */
  private async handleDisconnect(socket: Socket): Promise<void> {
    const { user, sessionId, ruleId } = socket.data as SocketData;
    
    if (!user) return;
    
    // 移除活跃用户记录
    this.activeUsers.delete(user.userId);
    
    // 从Redis中移除在线状态
    await redisClient.del(`user:online:${user.userId}`);
    
    // 更新用户状态为离线
    await User.findByIdAndUpdate(user.userId, { isOnline: false });
    
    // 如果用户在会话中，处理离开逻辑
    if (sessionId && ruleId) {
      // 离开房间
      socket.leave(sessionId);
      socket.leave(`rule:${ruleId}`);
      
      // 从Redis中移除用户
      await redisClient.srem(`collaboration:session:${sessionId}:users`, user.userId);
      
      // 清除用户会话记录
      const sessions = this.userSessions.get(user.userId);
      if (sessions) {
        const index = sessions.indexOf(sessionId);
        if (index > -1) sessions.splice(index, 1);
      }
      
      // 清除用户持有的所有锁定
      await this.releaseUserLocks(user.userId, ruleId);
      
      // 广播用户离开事件
      this.io.to(sessionId).emit('user-left', {
        userId: user.userId,
        name: user.name,
        timestamp: Date.now(),
      });
    }
    
    // 广播用户离线通知
    socket.broadcast.emit('user-disconnected', {
      userId: user.userId,
      name: user.name,
      timestamp: Date.now(),
    });
    
    console.log(`用户离线: ${user.name} (${user.userId})`);
  }

  /**
   * 释放用户持有的所有锁定
   */
  private async releaseUserLocks(userId: string, ruleId: string): Promise<void> {
    try {
      // 获取所有锁定键
      const lockKeys = await redisClient.keys('collaboration:lock:*');
      
      for (const key of lockKeys) {
        const lockData = await redisClient.get(key);
        if (lockData) {
          const lock = JSON.parse(lockData);
          if (lock.userId === userId && lock.ruleId === ruleId) {
            // 删除锁定
            await redisClient.del(key);
            
            // 广播锁定释放事件
            this.io.to(`rule:${ruleId}`).emit('element-unlocked', {
              ruleId: lock.ruleId,
              elementId: lock.elementId,
              elementType: lock.elementType,
            });
          }
        }
      }
    } catch (error) {
      console.error('释放用户锁定失败:', error);
    }
  }

  /**
   * 获取Socket.IO实例
   */
  public getIO(): SocketServer {
    return this.io;
  }

  /**
   * 获取在线用户数量
   */
  public getOnlineUserCount(): number {
    return this.activeUsers.size;
  }
}

// 导出单例实例
export default new SocketService();