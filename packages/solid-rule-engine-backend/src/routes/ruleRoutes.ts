import { Router } from 'express';
import ruleController from '../controllers/ruleController';
import authMiddleware from '../middleware/authMiddleware';
import validateRule from '../middleware/validateRule';

const router = Router();

// 规则相关路由
router.route('/rules')
  .get(authMiddleware, ruleController.getAllRules)      // 获取所有规则
  .post(authMiddleware, validateRule, ruleController.createRule); // 创建新规则

router.route('/rules/:id')
  .get(authMiddleware, ruleController.getRuleById)      // 获取单个规则
  .put(authMiddleware, validateRule, ruleController.updateRule)  // 更新规则
  .delete(authMiddleware, ruleController.deleteRule);   // 删除规则

// 规则版本管理
router.route('/rules/:id/versions')
  .get(authMiddleware, ruleController.getRuleVersions)  // 获取规则版本历史
  .post(authMiddleware, ruleController.createRuleVersion); // 创建新版本

router.route('/rules/:id/versions/:versionId')
  .get(authMiddleware, ruleController.getRuleVersion)   // 获取特定版本
  .post(authMiddleware, ruleController.restoreRuleVersion); // 恢复到特定版本

// 规则分支管理
router.route('/rules/:id/branches')
  .get(authMiddleware, ruleController.getRuleBranches)  // 获取规则分支
  .post(authMiddleware, ruleController.createBranch);   // 创建新分支

// 规则执行
router.route('/rules/:id/execute')
  .post(authMiddleware, ruleController.executeRule);    // 执行规则

// 规则导出/导入
router.route('/rules/export')
  .post(authMiddleware, ruleController.exportRules);    // 导出规则

router.route('/rules/import')
  .post(authMiddleware, ruleController.importRules);    // 导入规则

// 规则模板
router.route('/rule-templates')
  .get(authMiddleware, ruleController.getRuleTemplates) // 获取规则模板
  .post(authMiddleware, ruleController.createTemplate); // 创建规则模板

export default router;