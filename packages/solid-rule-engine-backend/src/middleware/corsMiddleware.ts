import { Request, Response, NextFunction } from 'express';
import { config } from '../config/config';

/**
 * CORS中间件 - 处理跨域资源共享
 */
const corsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // 允许的源
  const allowedOrigins = config.cors.allowedOrigins || ['http://localhost:3000', 'http://localhost:5173'];
  const origin = req.headers.origin || '';
  
  // 检查请求源是否在允许列表中
  if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  
  // 设置CORS响应头
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Max-Age', '86400'); // 24小时
  
  // 处理预检请求
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  
  next();
};

export default corsMiddleware;