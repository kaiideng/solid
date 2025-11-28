// 单元格值类型
export type CellValue = string | number | boolean | null;

// 单元格错误类型
export type CellError = 'DIV0' | 'NA' | 'NAME?' | 'NULL!' | 'NUM!' | 'REF!' | 'VALUE!' | 'CIRCULAR';

// 单元格定义
export interface Cell {
  id: string; // 单元格ID，如A1, B2
  value?: CellValue; // 单元格值
  formula?: string; // 公式
  isFormula: boolean; // 是否是公式
  error?: CellError; // 错误类型
  dependencies: string[]; // 依赖的单元格ID列表
  dependents: string[]; // 依赖此单元格的单元格ID列表
  lastModified: number; // 最后修改时间戳
  modifiedBy: string; // 修改者
}

// 公式依赖关系
export interface FormulaDependency {
  cellId: string;
  value?: CellValue;
  formula?: string;
}

// 用户定义
export interface User {
  id: string;
  name: string;
  color: string;
  cursor?: string; // 当前光标所在单元格ID
  isCurrent: boolean; // 是否是当前用户
}

// 版本定义
export interface Version {
  id: string; // 版本ID
  timestamp: number; // 版本创建时间戳
  author: string; // 版本作者
  changes: CellChange[]; // 此版本的更改
  branch: string; // 所属分支
}

// 单元格更改记录
export interface CellChange {
  cellId: string;
  oldValue?: CellValue;
  newValue?: CellValue;
  oldFormula?: string;
  newFormula?: string;
  timestamp: number;
  modifiedBy: string;
}

// 分支定义
export interface Branch {
  name: string; // 分支名称
  lastCommit: string; // 最后一次提交ID
  createdAt: number; // 分支创建时间
}

// WebSocket消息类型
export interface WebSocketMessage {
  type: string;
  data: any;
}

// 单元格更新消息
export interface CellUpdateMessage {
  cellId: string;
  value?: CellValue;
  formula?: string;
  timestamp: number;
  modifiedBy: string;
}

// 用户光标移动消息
export interface UserCursorMessage {
  userId: string;
  cellId: string;
  timestamp: number;
}

// 用户加入消息
export interface UserJoinMessage {
  userId: string;
  name: string;
  color: string;
}

// 用户离开消息
export interface UserLeaveMessage {
  userId: string;
}

// 版本回溯消息
export interface VersionRevertMessage {
  versionId: string;
  timestamp: number;
  revertedBy: string;
}

// 分支切换消息
export interface BranchSwitchMessage {
  branchName: string;
  switchedBy: string;
}

// 分支创建消息
export interface BranchCreateMessage {
  branchName: string;
  baseVersion: string;
  createdAt: number;
  createdBy: string;
}
