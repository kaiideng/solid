import { Router } from 'express';
import ruleRoutes from './ruleRoutes';
import userRoutes from './userRoutes';
import collaborationRoutes from './collaborationRoutes';
import { CustomError } from '../middleware/errorHandler';

const router = Router();

// API路由
router.use('/rules', ruleRoutes);
router.use('/users', userRoutes);
router.use('/collaboration', collaborationRoutes);

// 健康检查端点
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    message: 'Solid Rule Engine Backend is running',
    timestamp: new Date().toISOString(),
  });
});

// 根路径
router.get('/', (req, res) => {
  res.status(200).json({
    message: 'Welcome to Solid Rule Engine API',
    version: '1.0.0',
    docs: '/api/docs',
  });
});

// 404 处理
router.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.path,
  });
});

// 404处理
router.use((req, res, next) => {
  next(new CustomError('接口不存在', 404));
});

export default router;