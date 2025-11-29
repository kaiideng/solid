import { Router } from 'express';
import collaborationController from '../controllers/collaborationController';
import authMiddleware from '../middleware/authMiddleware';

const router = Router();

// 协作会话管理
router.route('/collaboration/sessions')
  .get(authMiddleware, collaborationController.getActiveSessions) // 获取活跃会话
  .post(authMiddleware, collaborationController.createSession); // 创建新会话

router.route('/collaboration/sessions/:sessionId')
  .get(authMiddleware, collaborationController.getSession) // 获取会话详情
  .delete(authMiddleware, collaborationController.endSession); // 结束会话

// 用户操作历史
router.route('/collaboration/history')
  .get(authMiddleware, collaborationController.getActionHistory) // 获取操作历史
  .delete(authMiddleware, collaborationController.clearHistory); // 清空历史记录

router.route('/collaboration/history/:ruleId')
  .get(authMiddleware, collaborationController.getRuleActionHistory); // 获取特定规则的操作历史

// 实时协作状态
router.route('/collaboration/status/:ruleId')
  .get(authMiddleware, collaborationController.getCollaborationStatus); // 获取协作状态

// 锁定管理（防止冲突）
router.route('/collaboration/locks')
  .get(authMiddleware, collaborationController.getActiveLocks) // 获取活跃锁定
  .post(authMiddleware, collaborationController.acquireLock); // 获取锁定

router.route('/collaboration/locks/:lockId')
  .delete(authMiddleware, collaborationController.releaseLock); // 释放锁定

// 用户在线状态订阅
router.route('/collaboration/presence/:ruleId')
  .get(authMiddleware, collaborationController.getPresenceUsers); // 获取当前规则的在线用户

export default router;