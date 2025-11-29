import { Request, Response, NextFunction } from 'express';

/**
 * 用户验证中间件对象
 */
const validateUser = {
  /**
   * 验证用户注册数据
   */
  register: (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, email, password } = req.body;
      const errors: string[] = [];
      
      // 验证用户名
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        errors.push('用户名长度至少为2个字符');
      }
      
      // 验证邮箱
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        errors.push('请提供有效的邮箱地址');
      }
      
      // 验证密码
      if (!password || typeof password !== 'string' || password.length < 6) {
        errors.push('密码长度至少为6个字符');
      }
      
      // 验证颜色（可选）
      if (req.body.color) {
        const colorRegex = /^#[0-9A-Fa-f]{6}$/;
        if (!colorRegex.test(req.body.color)) {
          errors.push('请提供有效的颜色代码（如：#FF0000）');
        }
      }
      
      // 返回错误或继续
      if (errors.length > 0) {
        return res.status(400).json({
          error: '注册数据验证失败',
          message: '提供的用户数据无效',
          details: errors,
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        error: '验证过程中发生错误',
        message: '用户注册验证失败',
      });
    }
  },
  
  /**
   * 验证用户登录数据
   */
  login: (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const errors: string[] = [];
      
      // 验证邮箱
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        errors.push('请提供有效的邮箱地址');
      }
      
      // 验证密码
      if (!password || typeof password !== 'string') {
        errors.push('请提供密码');
      }
      
      // 返回错误或继续
      if (errors.length > 0) {
        return res.status(400).json({
          error: '登录数据验证失败',
          message: '提供的登录凭据无效',
          details: errors,
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        error: '验证过程中发生错误',
        message: '用户登录验证失败',
      });
    }
  },
  
  /**
   * 验证用户更新数据
   */
  update: (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, email, color } = req.body;
      const errors: string[] = [];
      
      // 验证用户名（如果提供）
      if (name !== undefined) {
        if (typeof name !== 'string' || name.trim().length < 2) {
          errors.push('用户名长度至少为2个字符');
        }
      }
      
      // 验证邮箱（如果提供）
      if (email !== undefined) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          errors.push('请提供有效的邮箱地址');
        }
      }
      
      // 验证颜色（如果提供）
      if (color !== undefined) {
        const colorRegex = /^#[0-9A-Fa-f]{6}$/;
        if (!colorRegex.test(color)) {
          errors.push('请提供有效的颜色代码（如：#FF0000）');
        }
      }
      
      // 验证密码更新（如果提供）
      if (req.body.password) {
        if (typeof req.body.password !== 'string' || req.body.password.length < 6) {
          errors.push('新密码长度至少为6个字符');
        }
        if (!req.body.oldPassword) {
          errors.push('请提供旧密码以更新密码');
        }
      }
      
      // 返回错误或继续
      if (errors.length > 0) {
        return res.status(400).json({
          error: '更新数据验证失败',
          message: '提供的用户数据无效',
          details: errors,
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        error: '验证过程中发生错误',
        message: '用户更新验证失败',
      });
    }
  },
  
  /**
   * 验证用户创建数据（管理员功能）
   */
  create: (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, email, password, roles } = req.body;
      const errors: string[] = [];
      
      // 验证必填字段
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        errors.push('用户名长度至少为2个字符');
      }
      
      // 验证邮箱
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        errors.push('请提供有效的邮箱地址');
      }
      
      // 验证密码
      if (!password || typeof password !== 'string' || password.length < 6) {
        errors.push('密码长度至少为6个字符');
      }
      
      // 验证角色（如果提供）
      if (roles && !Array.isArray(roles)) {
        errors.push('角色必须是数组格式');
      }
      
      // 返回错误或继续
      if (errors.length > 0) {
        return res.status(400).json({
          error: '用户创建数据验证失败',
          message: '提供的用户数据无效',
          details: errors,
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        error: '验证过程中发生错误',
        message: '用户创建验证失败',
      });
    }
  },
};

export default validateUser;