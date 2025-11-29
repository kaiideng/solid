import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import UserAction from '../models/UserAction';
import config from '../config/config';
import { NotFoundError, BadRequestError, UnauthorizedError, InternalServerError } from '../middleware/errorHandler';
import redisClient from '../config/redis';

// 定义请求的用户信息接口
interface AuthenticatedRequest extends Request {
  user?: any;
}

/**
 * 用户控制器
 */
const userController = {
  /**
   * 用户注册
   */
  register: async (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body;
      
      // 检查邮箱是否已存在
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        throw new BadRequestError('邮箱已被注册');
      }
      
      // 生成密码哈希
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);
      
      // 生成随机颜色
      const randomColor = `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`;
      
      // 创建用户
      const user = await User.create({
        name,
        email,
        password: passwordHash,
        color: req.body.color || randomColor,
        roles: ['user'], // 默认角色
        isOnline: true,
      });
      
      // 生成JWT令牌
      const token = generateToken(user._id);
      
      // 记录操作
      await UserAction.logAction(user._id, 'REGISTER', { email });
      
      res.status(201).json({
        message: '注册成功',
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          color: user.color,
          roles: user.roles,
        },
        token,
      });
    } catch (error) {
      if (error instanceof BadRequestError) throw error;
      if (error.name === 'ValidationError') {
        throw new BadRequestError('用户验证失败', error.errors);
      }
      throw new InternalServerError('注册失败');
    }
  },
  
  /**
   * 用户登录
   */
  login: async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      
      // 查找用户
      const user = await User.findOne({ email });
      if (!user) {
        throw new UnauthorizedError('邮箱或密码错误');
      }
      
      // 验证密码
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        throw new UnauthorizedError('邮箱或密码错误');
      }
      
      // 更新在线状态
      user.isOnline = true;
      await user.save();
      
      // 生成JWT令牌
      const token = generateToken(user._id);
      
      // 记录操作
      await UserAction.logAction(user._id, 'LOGIN', { ip: req.ip });
      
      res.status(200).json({
        message: '登录成功',
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          color: user.color,
          roles: user.roles,
        },
        token,
      });
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new InternalServerError('登录失败');
    }
  },
  
  /**
   * 用户登出
   */
  logout: async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 更新用户在线状态
      const user = await User.findById(req.user._id);
      if (user) {
        user.isOnline = false;
        await user.save();
      }
      
      // 获取token并添加到黑名单（可选）
      const token = req.header('Authorization')?.replace('Bearer ', '');
      if (token) {
        // 计算token剩余过期时间
        const decoded = jwt.decode(token) as { exp: number };
        if (decoded?.exp) {
          const expiryTime = decoded.exp - Math.floor(Date.now() / 1000);
          if (expiryTime > 0) {
            await redisClient.set(`blacklist:${token}`, '1', expiryTime);
          }
        }
      }
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'LOGOUT', {});
      
      res.status(200).json({
        message: '登出成功',
      });
    } catch (error) {
      throw new InternalServerError('登出失败');
    }
  },
  
  /**
   * 刷新令牌
   */
  refreshToken: async (req: Request, res: Response) => {
    try {
      const { token } = req.body;
      
      if (!token) {
        throw new BadRequestError('缺少令牌');
      }
      
      // 验证当前令牌
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
      
      // 检查用户是否存在
      const user = await User.findById(decoded.userId);
      if (!user || !user.isOnline) {
        throw new UnauthorizedError('用户未登录');
      }
      
      // 生成新令牌
      const newToken = generateToken(user._id);
      
      res.status(200).json({
        message: '令牌刷新成功',
        token: newToken,
      });
    } catch (error) {
      if (error instanceof BadRequestError || error instanceof UnauthorizedError) throw error;
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        throw new UnauthorizedError('无效的令牌');
      }
      throw new InternalServerError('刷新令牌失败');
    }
  },
  
  /**
   * 获取当前用户信息
   */
  getCurrentUser: async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 查找用户
      const user = await User.findById(req.user._id).select('-password').lean();
      
      if (!user) {
        throw new NotFoundError('用户不存在');
      }
      
      res.status(200).json(user);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new InternalServerError('获取用户信息失败');
    }
  },
  
  /**
   * 更新当前用户信息
   */
  updateCurrentUser: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const updateData = { ...req.body };
      
      // 如果更新密码
      if (updateData.password) {
        const { oldPassword } = req.body;
        
        // 验证旧密码
        const user = await User.findById(req.user._id);
        if (!user) {
          throw new NotFoundError('用户不存在');
        }
        
        const isMatch = await bcrypt.compare(oldPassword, user.password);
        if (!isMatch) {
          throw new BadRequestError('旧密码错误');
        }
        
        // 生成新密码哈希
        const salt = await bcrypt.genSalt(10);
        updateData.password = await bcrypt.hash(updateData.password, salt);
        
        // 删除旧密码字段
        delete updateData.oldPassword;
      }
      
      // 不允许更新角色
      delete updateData.roles;
      delete updateData.isOnline;
      
      // 更新用户
      const user = await User.findByIdAndUpdate(
        req.user._id,
        updateData,
        { new: true, runValidators: true }
      ).select('-password').lean();
      
      if (!user) {
        throw new NotFoundError('用户不存在');
      }
      
      // 记录操作
      await UserAction.logAction(req.user._id, 'UPDATE_PROFILE', { changes: Object.keys(updateData) });
      
      res.status(200).json(user);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof BadRequestError) throw error;
      if (error.name === 'ValidationError') {
        throw new BadRequestError('用户验证失败', error.errors);
      }
      throw new InternalServerError('更新用户信息失败');
    }
  },
  
  /**
   * 获取所有用户（管理员功能）
   */
  getAllUsers: async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 检查管理员权限
      if (!req.user.roles || !req.user.roles.includes('admin')) {
        throw new UnauthorizedError('需要管理员权限');
      }
      
      const { page = 1, limit = 20, search = '' } = req.query;
      
      const query: any = {};
      
      // 添加搜索条件
      if (search) {
        query.$or = [
          { name: { $regex: search as string, $options: 'i' } },
          { email: { $regex: search as string, $options: 'i' } },
        ];
      }
      
      // 获取总数
      const total = await User.countDocuments(query);
      
      // 查询用户
      const users = await User.find(query)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit))
        .lean();
      
      res.status(200).json({
        data: users,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new InternalServerError('获取用户列表失败');
    }
  },
  
  /**
   * 获取在线用户列表
   */
  getOnlineUsers: async (req: AuthenticatedRequest, res: Response) => {
    try {
      const onlineUsers = await User.find({ isOnline: true })
        .select('name email color')
        .lean();
      
      res.status(200).json(onlineUsers);
    } catch (error) {
      throw new InternalServerError('获取在线用户失败');
    }
  },
};

/**
 * 生成JWT令牌
 */
function generateToken(userId: string): string {
  return jwt.sign(
    { userId },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expiresIn || '24h',
    }
  );
}

export default userController;