import { createSignal, createEffect } from 'solid-js';
import { Cell, CellValue, CellError, Version, Branch, CellChange } from '../types';
import { UserService } from './user';

// 生成随机ID
const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
};

// 公式解析器
class FormulaParser {
  // 提取公式中的所有单元格引用
  static extractCellReferences(formula: string): string[] {
    const regex = /[A-Z]+[0-9]+/g;
    const matches = formula.match(regex) || [];
    return [...new Set(matches)]; // 去重
  }

  // 计算公式值
  static calculate(formula: string, getCellValue: (cellId: string) => CellValue | undefined): { value?: CellValue; error?: CellError } {
    try {
      // 移除等号
      const expression = formula.substring(1);

      // 替换单元格引用为实际值
      let evaluatedExpression = expression;
      const cellReferences = this.extractCellReferences(expression);
      
      cellReferences.forEach((cellId) => {
        const value = getCellValue(cellId);
        if (value === undefined) {
          throw new Error('REF!');
        }
        evaluatedExpression = evaluatedExpression.replace(new RegExp(cellId, 'g'), value.toString());
      });

      // 简单的表达式计算（实际应用中应该使用更安全的计算方式）
      const result = eval(evaluatedExpression);
      return { value: result };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('REF!')) {
          return { error: 'REF!' };
        } else if (error.message.includes('Division by zero')) {
          return { error: 'DIV0' };
        } else if (error.message.includes('is not defined')) {
          return { error: 'NAME?' };
        } else if (error.message.includes('NaN')) {
          return { error: 'NUM!' };
        }
      }
      return { error: 'VALUE!' };
    }
  }
}

export class StoreService {
  private static instance: StoreService;
  private cells: Map<string, Cell> = new Map();
  private versions: Version[] = [];
  private branches: Branch[] = [];
  private currentBranch: string = 'main';
  private listeners: Map<string, Set<() => void>> = new Map();
  private versionHistoryLimit = 100; // 版本历史限制

  private constructor() {
    // 初始化默认分支
    this.branches.push({
      name: 'main',
      lastCommit: generateId(),
      createdAt: Date.now()
    });
  }

  public static getInstance(): StoreService {
    if (!StoreService.instance) {
      StoreService.instance = new StoreService();
    }
    return StoreService.instance;
  }

  // 初始化表格
  public initialize(rows: number, cols: number): void {
    this.cells.clear();
    this.versions = [];

    // 创建所有单元格
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cellId = this.getCellId(row, col);
        this.cells.set(cellId, {
          id: cellId,
          isFormula: false,
          dependencies: [],
          dependents: [],
          lastModified: Date.now(),
          modifiedBy: 'system'
        });
      }
    }

    // 创建初始版本
    this.createVersion('Initial version');
  }

  // 获取单元格ID
  private getCellId(rowIndex: number, colIndex: number): string {
    const columnName = String.fromCharCode(65 + colIndex);
    return `${columnName}${rowIndex + 1}`;
  }

  // 获取单元格
  public getCell(cellId: string): Cell | undefined {
    return this.cells.get(cellId);
  }

  // 更新单元格
  public updateCell(cellId: string, data: { value?: CellValue; formula?: string }): void {
    const cell = this.cells.get(cellId);
    if (!cell) return;

    const oldValue = cell.value;
    const oldFormula = cell.formula;
    const userService = UserService.getInstance();
    const currentUser = userService.getCurrentUser()!;

    // 更新单元格数据
    if (data.formula !== undefined) {
      cell.formula = data.formula;
      cell.isFormula = true;
      cell.value = undefined;

      // 解析公式依赖
      const dependencies = FormulaParser.extractCellReferences(data.formula);
      this.updateDependencies(cellId, dependencies);

      // 计算公式值
      const result = FormulaParser.calculate(data.formula, (depCellId) => {
        const depCell = this.cells.get(depCellId);
        return depCell?.value;
      });

      cell.value = result.value;
      cell.error = result.error;
    } else if (data.value !== undefined) {
      cell.value = data.value;
      cell.formula = undefined;
      cell.isFormula = false;
      cell.error = undefined;

      // 清除依赖
      this.updateDependencies(cellId, []);
    }

    cell.lastModified = Date.now();
    cell.modifiedBy = currentUser;

    // 更新依赖此单元格的单元格
    this.updateDependents(cellId);

    // 创建版本
    this.createVersion(`Update cell ${cellId}`);

    this.notifyListeners('cell-updated');
  }

  // 更新依赖关系
  private updateDependencies(cellId: string, newDependencies: string[]): void {
    const cell = this.cells.get(cellId);
    if (!cell) return;

    // 移除旧依赖
    cell.dependencies.forEach((depCellId) => {
      const depCell = this.cells.get(depCellId);
      if (depCell) {
        depCell.dependents = depCell.dependents.filter((d) => d !== cellId);
      }
    });

    // 添加新依赖
    cell.dependencies = newDependencies;
    newDependencies.forEach((depCellId) => {
      const depCell = this.cells.get(depCellId);
      if (depCell && !depCell.dependents.includes(cellId)) {
        depCell.dependents.push(cellId);
      }
    });

    // 检查循环引用
    if (this.hasCircularReference(cellId)) {
      cell.error = 'CIRCULAR';
    }
  }

  // 更新依赖此单元格的单元格
  private updateDependents(cellId: string): void {
    const cell = this.cells.get(cellId);
    if (!cell) return;

    // 递归更新所有依赖项
    const updateDependent = (dependentCellId: string) => {
      const dependentCell = this.cells.get(dependentCellId);
      if (!dependentCell || !dependentCell.isFormula || !dependentCell.formula) return;

      // 重新计算公式
      const result = FormulaParser.calculate(dependentCell.formula, (depCellId) => {
        const depCell = this.cells.get(depCellId);
        return depCell?.value;
      });

      dependentCell.value = result.value;
      dependentCell.error = result.error;
      dependentCell.lastModified = Date.now();

      // 继续更新依赖项的依赖项
      dependentCell.dependents.forEach(updateDependent);
    };

    cell.dependents.forEach(updateDependent);
  }

  // 检查循环引用
  public hasCircularReference(startCellId: string): boolean {
    const visited = new Set<string>();
    const path = new Set<string>();

    const dfs = (cellId: string): boolean => {
      if (path.has(cellId)) {
        // 找到循环引用
        return true;
      }

      if (visited.has(cellId)) {
        return false;
      }

      visited.add(cellId);
      path.add(cellId);

      const cell = this.cells.get(cellId);
      if (cell) {
        for (const depCellId of cell.dependencies) {
          if (dfs(depCellId)) {
            return true;
          }
        }
      }

      path.delete(cellId);
      return false;
    };

    return dfs(startCellId);
  }

  // 获取依赖项
  public getDependencies(cellId: string): Array<{ cellId: string; value?: CellValue; formula?: string }> {
    const cell = this.cells.get(cellId);
    if (!cell) return [];

    return cell.dependencies.map((depCellId) => {
      const depCell = this.cells.get(depCellId);
      return {
        cellId: depCellId,
        value: depCell?.value,
        formula: depCell?.formula
      };
    });
  }

  // 获取被依赖项
  public getDependents(cellId: string): Array<{ cellId: string; value?: CellValue; formula?: string }> {
    const cell = this.cells.get(cellId);
    if (!cell) return [];

    return cell.dependents.map((depCellId) => {
      const depCell = this.cells.get(depCellId);
      return {
        cellId: depCellId,
        value: depCell?.value,
        formula: depCell?.formula
      };
    });
  }

  // 创建版本
  private createVersion(description: string): void {
    const userService = UserService.getInstance();
    const currentUser = userService.getCurrentUser()!;

    const version: Version = {
      id: generateId(),
      timestamp: Date.now(),
      author: currentUser,
      changes: [], // 简化处理，实际应该记录具体更改
      branch: this.currentBranch
    };

    this.versions.unshift(version);

    // 限制版本历史数量
    if (this.versions.length > this.versionHistoryLimit) {
      this.versions = this.versions.slice(0, this.versionHistoryLimit);
    }

    // 更新当前分支的最后提交
    const currentBranch = this.branches.find((b) => b.name === this.currentBranch);
    if (currentBranch) {
      currentBranch.lastCommit = version.id;
    }

    this.notifyListeners('versions-changed');
    this.notifyListeners('branches-changed');
  }

  // 获取版本列表
  public getVersions(): Version[] {
    return this.versions.filter((v) => v.branch === this.currentBranch);
  }

  // 回溯到指定版本
  public revertToVersion(versionId: string): void {
    // 简化处理，实际应该根据版本记录恢复数据
    console.log(`Reverting to version ${versionId}`);
    this.createVersion(`Revert to version ${versionId.slice(0, 8)}`);
  }

  // 创建分支
  public createBranch(branchName: string): void {
    if (this.branches.find((b) => b.name === branchName)) {
      console.error(`Branch ${branchName} already exists`);
      return;
    }

    const userService = UserService.getInstance();
    const currentUser = userService.getCurrentUser()!;

    const branch: Branch = {
      name: branchName,
      lastCommit: generateId(),
      createdAt: Date.now()
    };

    this.branches.push(branch);
    this.notifyListeners('branches-changed');
  }

  // 切换分支
  public switchBranch(branchName: string): void {
    const branch = this.branches.find((b) => b.name === branchName);
    if (!branch) {
      console.error(`Branch ${branchName} not found`);
      return;
    }

    this.currentBranch = branchName;
    this.notifyListeners('branches-changed');
    this.notifyListeners('versions-changed');
  }

  // 获取分支列表
  public getBranches(): Branch[] {
    return this.branches;
  }

  // 获取当前分支
  public getCurrentBranch(): string {
    return this.currentBranch;
  }

  // 添加监听器
  public on(event: string, callback: () => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  // 移除监听器
  public off(event: string, callback: () => void): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      if (callbacks.size === 0) {
        this.listeners.delete(event);
      }
    }
  }

  // 通知监听器
  private notifyListeners(event: string): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => {
        try {
          callback();
        } catch (error) {
          console.error('Error in store listener:', error);
        }
      });
    }
  }
}
