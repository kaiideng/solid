import { Request, Response, NextFunction } from 'express';

/**
 * 日志中间件 - 记录API请求
 */
const loggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  const { method, url, headers, body } = req;
  
  // 不记录敏感信息的请求体
  const safeBody = sanitizeBody(body);
  
  // 监听响应结束事件
  res.on('finish', () => {
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    const statusCode = res.statusCode;
    const clientIP = req.ip || req.connection.remoteAddress || '';
    
    // 构建日志信息
    const logMessage = {
      timestamp: new Date().toISOString(),
      method,
      url,
      status: statusCode,
      responseTime: `${responseTime}ms`,
      clientIP,
      userAgent: headers['user-agent'] || '',
      requestBody: safeBody,
    };
    
    // 根据状态码决定日志级别
    if (statusCode >= 500) {
      console.error('[ERROR] API Request:', logMessage);
    } else if (statusCode >= 400) {
      console.warn('[WARN] API Request:', logMessage);
    } else {
      console.info('[INFO] API Request:', logMessage);
    }
  });
  
  next();
};

/**
 * 清理请求体中的敏感信息
 */
const sanitizeBody = (body: any): any => {
  if (!body || typeof body !== 'object') {
    return body;
  }
  
  const safeBody = { ...body };
  
  // 移除敏感字段
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey'];
  sensitiveFields.forEach(field => {
    if (safeBody[field]) {
      safeBody[field] = '******';
    }
  });
  
  // 如果请求体过大，限制其大小
  const stringified = JSON.stringify(safeBody);
  if (stringified.length > 1000) {
    return { truncated: true, size: stringified.length };
  }
  
  return safeBody;
};

export default loggerMiddleware;