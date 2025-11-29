import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

// 定义错误响应接口
interface ErrorResponse {
  error: string;
  message: string;
  details?: any;
  stack?: string;
}

/**
 * 全局错误处理中间件
 */
const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  // 默认错误配置
  let statusCode = 500;
  const errorResponse: ErrorResponse = {
    error: '服务器错误',
    message: '服务器内部发生错误',
  };
  
  // 开发环境下显示错误栈
  if (process.env.NODE_ENV === 'development') {
    errorResponse.stack = err.stack;
  }
  
  // Mongoose验证错误
  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    errorResponse.error = '验证失败';
    errorResponse.message = '请求数据验证失败';
    errorResponse.details = Object.values(err.errors).map((e: any) => e.message);
    
  // Mongoose类型错误
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    errorResponse.error = '数据类型错误';
    errorResponse.message = `无效的${err.path}: ${err.value}`;
    
  // 身份认证错误
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorResponse.error = '无效的认证';
    errorResponse.message = '令牌无效或已损坏';
    
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorResponse.error = '认证过期';
    errorResponse.message = '令牌已过期，请重新登录';
    
  // MongoDB重复键错误
  } else if (err.code === 11000) {
    statusCode = 409;
    errorResponse.error = '资源冲突';
    const field = Object.keys(err.keyValue)[0];
    errorResponse.message = `${field}已被使用`;
    
  // 自定义错误
  } else if (err.statusCode) {
    statusCode = err.statusCode;
    errorResponse.error = err.error || '请求失败';
    errorResponse.message = err.message || '操作未能完成';
    errorResponse.details = err.details;
    
  // 404错误
  } else if (err.name === 'NotFoundError') {
    statusCode = 404;
    errorResponse.error = '资源未找到';
    errorResponse.message = err.message || '请求的资源不存在';
    
  // 权限错误
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 403;
    errorResponse.error = '权限不足';
    errorResponse.message = err.message || '您没有权限执行此操作';
  }
  
  // 记录错误日志
  console.error('Error:', {
    statusCode,
    path: req.path,
    method: req.method,
    error: err,
  });
  
  // 返回错误响应
  res.status(statusCode).json(errorResponse);
};

/**
 * 创建自定义错误
 */
export class CustomError extends Error {
  statusCode: number;
  details?: any;
  
  constructor(message: string, statusCode: number, details?: any) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.details = details;
    
    // 捕获错误栈
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 创建400错误
 */
export class BadRequestError extends CustomError {
  constructor(message: string, details?: any) {
    super(message, 400, details);
    this.name = 'BadRequestError';
  }
}

/**
 * 创建401错误
 */
export class UnauthorizedError extends CustomError {
  constructor(message: string) {
    super(message, 401);
    this.name = 'UnauthorizedError';
  }
}

/**
 * 创建403错误
 */
export class ForbiddenError extends CustomError {
  constructor(message: string) {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

/**
 * 创建404错误
 */
export class NotFoundError extends CustomError {
  constructor(message: string) {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

/**
 * 创建500错误
 */
export class InternalServerError extends CustomError {
  constructor(message: string, details?: any) {
    super(message, 500, details);
    this.name = 'InternalServerError';
  }
}

export default errorHandler;