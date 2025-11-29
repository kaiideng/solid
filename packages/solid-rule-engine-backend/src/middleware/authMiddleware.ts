import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { User } from '../models/User';

// 定义请求的用户信息接口
interface AuthenticatedRequest extends Request {
  user?: any;
}

/**
 * 认证中间件 - 验证用户身份
 */
const authMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    // 从请求头获取token
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        error: '未授权访问',
        message: '缺少认证令牌',
      });
    }
    
    // 验证token
    const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
    
    // 查找用户并检查token是否有效
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        error: '未授权访问',
        message: '用户不存在',
      });
    }
    
    // 将用户信息添加到请求对象
    req.user = user;
    
    // 检查用户是否在线
    user.isOnline = true;
    await user.save();
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: '认证过期',
        message: '令牌已过期，请重新登录',
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: '无效的令牌',
        message: '令牌格式错误',
      });
    }
    
    res.status(401).json({
      error: '认证失败',
      message: '无法验证身份',
    });
  }
};

/**
 * 管理员权限中间件
 */
export const adminMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: '未授权访问',
        message: '用户未认证',
      });
    }
    
    if (!req.user.roles || !req.user.roles.includes('admin')) {
      return res.status(403).json({
        error: '权限不足',
        message: '需要管理员权限',
      });
    }
    
    next();
  } catch (error) {
    res.status(500).json({
      error: '服务器错误',
      message: '权限验证失败',
    });
  }
};

/**
 * 可选的认证中间件 - 不强制要求认证
 */
export const optionalAuthMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (token) {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
      const user = await User.findById(decoded.userId).select('-password');
      
      if (user) {
        req.user = user;
        user.isOnline = true;
        await user.save();
      }
    }
    
    next();
  } catch (error) {
    // 忽略认证错误，允许继续请求
    next();
  }
};

export default authMiddleware;