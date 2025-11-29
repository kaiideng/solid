import { Router } from 'express';
import userController from '../controllers/userController';
import authMiddleware from '../middleware/authMiddleware';
import validateUser from '../middleware/validateUser';

const router = Router();

// 用户认证路由
router.post('/auth/register', validateUser.register, userController.register);
router.post('/auth/login', validateUser.login, userController.login);
router.post('/auth/logout', authMiddleware, userController.logout);
router.post('/auth/refresh-token', userController.refreshToken);

// 用户信息路由
router.route('/users/me')
  .get(authMiddleware, userController.getCurrentUser) // 获取当前用户信息
  .put(authMiddleware, validateUser.update, userController.updateCurrentUser); // 更新当前用户信息

// 用户管理路由（仅管理员）
router.route('/users')
  .get(authMiddleware, userController.getAllUsers) // 获取所有用户
  .post(authMiddleware, validateUser.create, userController.createUser); // 创建新用户

router.route('/users/:id')
  .get(authMiddleware, userController.getUserById) // 获取特定用户
  .put(authMiddleware, validateUser.update, userController.updateUser) // 更新用户信息
  .delete(authMiddleware, userController.deleteUser); // 删除用户

// 用户在线状态
router.route('/users/online-status')
  .get(authMiddleware, userController.getOnlineUsers); // 获取在线用户列表

// 用户权限管理
router.route('/users/:id/roles')
  .get(authMiddleware, userController.getUserRoles) // 获取用户角色
  .put(authMiddleware, userController.updateUserRoles); // 更新用户角色

export default router;