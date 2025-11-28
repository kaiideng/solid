import { test, expect } from '@playwright/test';

test('页面加载并显示标题', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await expect(page).toHaveTitle(/Solid Collaborative Spreadsheet/);
  await expect(page.locator('h1')).toHaveText('Solid Collaborative Spreadsheet');
});

test('公式栏存在并可以输入', async ({ page }) => {
  await page.goto('http://localhost:3000');
  const formulaBar = page.locator('.formula-bar-input');
  await expect(formulaBar).toBeVisible();
  await formulaBar.fill('Hello World');
  await expect(formulaBar).toHaveValue('Hello World');
});

test('表格显示正确的行和列', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // 检查列标题
  const columnHeaders = page.locator('.column-header');
  await expect(columnHeaders).toHaveCount(26); // A-Z
  await expect(columnHeaders.nth(0)).toHaveText('A');
  await expect(columnHeaders.nth(25)).toHaveText('Z');
  
  // 检查行标题
  const rowHeaders = page.locator('.row-header');
  await expect(rowHeaders).toHaveCount(1000); // 1000行
  await expect(rowHeaders.nth(0)).toHaveText('1');
  await expect(rowHeaders.nth(999)).toHaveText('1000');
});

test('单元格可以编辑', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // 点击单元格A1
  const cellA1 = page.locator('.cell').nth(0);
  await cellA1.dblclick();
  
  // 输入内容
  const editor = page.locator('.cell-editor');
  await expect(editor).toBeVisible();
  await editor.fill('Test Value');
  await editor.press('Enter');
  
  // 检查内容是否保存
  await expect(cellA1.locator('.cell-value')).toHaveText('Test Value');
});

test('用户列表组件存在', async ({ page }) => {
  await page.goto('http://localhost:3000');
  const userList = page.locator('.user-list');
  await expect(userList).toBeVisible();
  await expect(userList.locator('.component-header')).toHaveText('在线用户 (1)');
});

test('公式检查器组件存在', async ({ page }) => {
  await page.goto('http://localhost:3000');
  const formulaInspector = page.locator('.formula-inspector');
  await expect(formulaInspector).toBeVisible();
  await expect(formulaInspector.locator('.component-header')).toHaveText('公式检查器');
});

test('版本控制组件存在', async ({ page }) => {
  await page.goto('http://localhost:3000');
  const versionControl = page.locator('.version-control');
  await expect(versionControl).toBeVisible();
  await expect(versionControl.locator('.component-header')).toHaveText('版本控制');
});

test('可以创建新分支', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // 点击新建分支按钮
  const createBranchBtn = page.locator('.create-branch-btn');
  await expect(createBranchBtn).toBeVisible();
  
  // 模拟prompt
  page.on('dialog', async (dialog) => {
    await dialog.accept('feature-branch');
  });
  
  await createBranchBtn.click();
  
  // 检查新分支是否创建
  const branchItems = page.locator('.branch-item');
  await expect(branchItems).toHaveCount(2); // main + feature-branch
});
