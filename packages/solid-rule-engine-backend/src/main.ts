import express, { Express } from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config, validateConfig, isDevelopment } from './config/config';
import { connectDatabase, disconnectDatabase } from './config/database';
import { setupSocketService } from './services/socketService';
import { redisService } from './services/redisService';
import routes from './routes';
import { corsMiddleware } from './middleware/corsMiddleware';
import { loggerMiddleware } from './middleware/loggerMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { rateLimitMiddleware } from './middleware/rateLimitMiddleware';
import { CustomError } from './middleware/errorHandler';

class Application {
  private app: Express;
  private server: http.Server;
  private io: SocketIOServer | null = null;
  private isShuttingDown = false;

  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
    this.setupShutdownHandlers();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    // 解析JSON请求体
    this.app.use(express.json({ limit: '10mb' }));
    
    // 解析URL编码的请求体
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    
    // 安全头中间件
    this.app.use((req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      next();
    });
    
    // CORS中间件
    this.app.use(corsMiddleware);
    
    // 日志中间件
    this.app.use(loggerMiddleware);
    
    // 速率限制中间件
    this.app.use(rateLimitMiddleware);
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // API路由前缀
    this.app.use(config.apiPrefix, routes);
    
    // 健康检查端点
    this.app.get('/health', (req, res) => {
      res.status(200).json({
        status: 'ok',
        time: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0',
      });
    });
    
    // 根路径
    this.app.get('/', (req, res) => {
      res.status(200).json({
        name: 'Solid Rule Engine Backend',
        version: process.env.npm_package_version || '1.0.0',
        status: 'running',
        environment: config.env,
      });
    });
    
    // 404处理
    this.app.use((req, res, next) => {
      next(new CustomError('接口不存在', 404));
    });
  }

  /**
   * 设置错误处理
   */
  private setupErrorHandling(): void {
    // 全局错误处理中间件
    this.app.use(errorHandler);
  }

  /**
   * 设置Socket.IO
   */
  private setupSocketIO(): void {
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: config.cors.allowedOrigins,
        methods: ['GET', 'POST'],
        credentials: config.cors.credentials,
      },
      pingInterval: config.socket.pingInterval,
      pingTimeout: config.socket.pingTimeout,
      maxHttpBufferSize: 1e6, // 1MB
    });
    
    // 设置Socket服务
    setupSocketService(this.io);
  }

  /**
   * 设置关闭处理器
   */
  private setupShutdownHandlers(): void {
    const shutdown = async () => {
      if (this.isShuttingDown) return;
      this.isShuttingDown = true;
      
      console.log('开始关闭服务器...');
      
      try {
        // 关闭Socket.IO服务器
        if (this.io) {
          await new Promise<void>((resolve) => {
            this.io?.close(() => resolve());
          });
        }
        
        // 关闭Redis连接
        await redisService.disconnect();
        
        // 关闭数据库连接
        await disconnectDatabase();
        
        // 关闭HTTP服务器
        await new Promise<void>((resolve) => {
          this.server.close(() => resolve());
        });
        
        console.log('服务器已成功关闭');
        process.exit(0);
      } catch (error) {
        console.error('关闭服务器时出错:', error);
        process.exit(1);
      }
    };
    
    // 处理SIGINT信号（Ctrl+C）
    process.on('SIGINT', shutdown);
    
    // 处理SIGTERM信号（kill命令）
    process.on('SIGTERM', shutdown);
    
    // 处理未捕获的异常
    process.on('uncaughtException', (error) => {
      console.error('未捕获的异常:', error);
      shutdown().catch(() => process.exit(1));
    });
    
    // 处理未处理的Promise拒绝
    process.on('unhandledRejection', (error) => {
      console.error('未处理的Promise拒绝:', error);
      shutdown().catch(() => process.exit(1));
    });
  }

  /**
   * 启动应用程序
   */
  public async start(): Promise<void> {
    try {
      // 验证配置
      if (!validateConfig()) {
        console.error('配置验证失败');
        process.exit(1);
      }
      
      console.log(`启动Solid Rule Engine Backend v${process.env.npm_package_version || '1.0.0'}`);
      console.log(`环境: ${config.env}`);
      
      // 连接数据库
      console.log('正在连接数据库...');
      await connectDatabase();
      console.log('数据库连接成功');
      
      // 检查Redis连接
      console.log('正在连接Redis...');
      const redisConnected = await redisService.checkConnection();
      if (redisConnected) {
        console.log('Redis连接成功');
      } else {
        console.warn('Redis连接失败，部分功能可能受限');
      }
      
      // 设置Socket.IO
      this.setupSocketIO();
      
      // 启动服务器
      this.server.listen(config.port, config.host, () => {
        console.log(`服务器运行在 http://${config.host}:${config.port}`);
        console.log(`API文档地址: http://${config.host}:${config.port}${config.apiPrefix}/docs`);
        console.log(`健康检查地址: http://${config.host}:${config.port}/health`);
      });
      
    } catch (error) {
      console.error('启动服务器失败:', error);
      
      // 清理资源
      try {
        await redisService.disconnect();
        await disconnectDatabase();
      } catch (cleanupError) {
        console.error('清理资源时出错:', cleanupError);
      }
      
      process.exit(1);
    }
  }

  /**
   * 获取Express应用实例（用于测试）
   */
  public getApp(): Express {
    return this.app;
  }

  /**
   * 获取HTTP服务器实例（用于测试）
   */
  public getServer(): http.Server {
    return this.server;
  }
}

// 创建应用实例
const app = new Application();

// 启动应用
if (require.main === module) {
  app.start().catch((error) => {
    console.error('启动失败:', error);
    process.exit(1);
  });
}

// 导出应用实例（用于测试）
export default app;