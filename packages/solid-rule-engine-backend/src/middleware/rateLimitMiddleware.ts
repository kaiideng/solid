import { Request, Response, NextFunction } from 'express';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { config } from '../config/config';

// 定义请求的用户信息接口
interface AuthenticatedRequest extends Request {
  user?: any;
}

// 创建速率限制器实例
const rateLimiter = new RateLimiterMemory({
  points: config.rateLimit.points || 60, // 默认每分钟60个请求
  duration: config.rateLimit.duration || 60, // 60秒
});

// 管理员例外列表
const adminExceptions: string[] = [];

/**
 * 速率限制中间件
 */
const rateLimitMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    // 获取用户标识
    let key = req.ip || req.connection.remoteAddress || 'anonymous';
    
    // 如果用户已认证，使用用户ID作为键
    if (req.user) {
      key = `user_${req.user._id}`;
      
      // 检查是否为管理员且在例外列表中
      if (req.user.roles && req.user.roles.includes('admin') && adminExceptions.includes(req.user._id.toString())) {
        return next();
      }
    }
    
    // 对登录和注册接口设置更严格的限制
    if (req.path.includes('/auth/login') || req.path.includes('/auth/register')) {
      await new RateLimiterMemory({
        points: config.rateLimit.authPoints || 10,
        duration: config.rateLimit.authDuration || 60,
      }).consume(key);
    } else {
      // 常规API限制
      await rateLimiter.consume(key);
    }
    
    next();
  } catch (error) {
    // 处理速率限制错误
    if (error instanceof Error && 'msBeforeNext' in error) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);
      
      res.status(429).setHeader('Retry-After', retryAfter.toString()).json({
        error: '请求过于频繁',
        message: '您的请求频率超过了限制，请稍后再试',
        retryAfter,
      });
    } else {
      res.status(500).json({
        error: '服务器错误',
        message: '速率限制检查失败',
      });
    }
  }
};

/**
 * 添加管理员到速率限制例外列表
 */
export const addAdminException = (userId: string) => {
  if (!adminExceptions.includes(userId)) {
    adminExceptions.push(userId);
  }
};

/**
 * 从速率限制例外列表移除管理员
 */
export const removeAdminException = (userId: string) => {
  const index = adminExceptions.indexOf(userId);
  if (index > -1) {
    adminExceptions.splice(index, 1);
  }
};

export default rateLimitMiddleware;