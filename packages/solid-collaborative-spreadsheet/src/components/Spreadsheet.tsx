import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import { StoreService } from '../services/store';
import { SocketService } from '../services/socket';
import { UserService } from '../services/user';
import { Cell, CellValue, FormulaDependency } from '../types';

const Spreadsheet = () => {
  const [rows] = createSignal(1000);
  const [cols] = createSignal(26);
  const [selectedCell, setSelectedCell] = createSignal<string | null>(null);
  const [activeEditor, setActiveEditor] = createSignal<string | null>(null);
  const [formulaBarValue, setFormulaBarValue] = createSignal('');

  const storeService = StoreService.getInstance();
  const socketService = SocketService.getInstance();
  const userService = UserService.getInstance();

  // 获取列名（A, B, C, ..., Z）
  const getColumnName = (colIndex: number): string => {
    let name = '';
    let index = colIndex;
    while (index >= 0) {
      name = String.fromCharCode(65 + (index % 26)) + name;
      index = Math.floor(index / 26) - 1;
    }
    return name;
  };

  // 获取单元格ID（如A1, B2）
  const getCellId = (rowIndex: number, colIndex: number): string => {
    return `${getColumnName(colIndex)}${rowIndex + 1}`;
  };

  // 处理单元格点击
  const handleCellClick = (cellId: string) => {
    setSelectedCell(cellId);
    const cell = storeService.getCell(cellId);
    setFormulaBarValue(cell?.formula || cell?.value?.toString() || '');
  };

  // 处理单元格双击
  const handleCellDoubleClick = (cellId: string) => {
    setActiveEditor(cellId);
    const cell = storeService.getCell(cellId);
    setFormulaBarValue(cell?.formula || cell?.value?.toString() || '');
  };

  // 处理编辑器失焦
  const handleEditorBlur = (cellId: string) => {
    setActiveEditor(null);
    updateCellValue(cellId);
  };

  // 处理编辑器按键
  const handleEditorKeyDown = (e: KeyboardEvent, cellId: string) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      setActiveEditor(null);
      updateCellValue(cellId);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setActiveEditor(null);
      const cell = storeService.getCell(cellId);
      setFormulaBarValue(cell?.formula || cell?.value?.toString() || '');
    }
  };

  // 更新单元格值
  const updateCellValue = (cellId: string) => {
    const value = formulaBarValue().trim();
    if (value !== '') {
      storeService.updateCell(cellId, { formula: value.startsWith('=') ? value : undefined, value: value.startsWith('=') ? undefined : value });
      socketService.emit('cell-update', { cellId, value });
    }
  };

  // 处理公式栏变化
  const handleFormulaBarChange = (value: string) => {
    setFormulaBarValue(value);
    if (selectedCell()) {
      // 实时预览
      storeService.updateCell(selectedCell()!, { formula: value.startsWith('=') ? value : undefined, value: value.startsWith('=') ? undefined : value });
    }
  };

  // 处理公式栏确认
  const handleFormulaBarConfirm = () => {
    if (selectedCell()) {
      updateCellValue(selectedCell()!);
    }
  };

  // 监听单元格变化
  const handleCellUpdate = (data: { cellId: string; value: string }) => {
    storeService.updateCell(data.cellId, { formula: data.value.startsWith('=') ? data.value : undefined, value: data.value.startsWith('=') ? undefined : data.value });
  };

  // 监听用户光标移动
  const handleUserCursorMove = (data: { userId: string; cellId: string }) => {
    userService.updateUserCursor(data.userId, data.cellId);
  };

  // 计算单元格显示值
  const getCellDisplayValue = (cell: Cell | undefined): string => {
    if (!cell) return '';
    if (cell.error) return `#${cell.error}`;
    if (cell.value !== undefined) return cell.value.toString();
    if (cell.formula) return cell.formula;
    return '';
  };

  // 获取单元格样式
  const getCellStyle = (cell: Cell | undefined): string => {
    const styles = [];
    if (cell?.error) styles.push('error');
    if (cell?.isFormula) styles.push('formula');
    return styles.join(' ');
  };

  onMount(() => {
    // 初始化表格数据
    storeService.initialize(rows(), cols());

    // 监听WebSocket事件
    socketService.on('cell-update', handleCellUpdate);
    socketService.on('user-cursor-move', handleUserCursorMove);

    // 模拟一些初始数据
    storeService.updateCell('A1', { value: 'Hello' });
    storeService.updateCell('B1', { value: 'World' });
    storeService.updateCell('C1', { formula: '=A1&B1' });
  });

  onCleanup(() => {
    socketService.off('cell-update', handleCellUpdate);
    socketService.off('user-cursor-move', handleUserCursorMove);
  });

  // 当选中单元格变化时，更新公式栏
  createEffect(() => {
    const cell = selectedCell() ? storeService.getCell(selectedCell()!) : undefined;
    setFormulaBarValue(cell?.formula || cell?.value?.toString() || '');
  });

  // 当活动编辑器变化时，聚焦到编辑器
  createEffect(() => {
    if (activeEditor()) {
      const editor = document.getElementById(`editor-${activeEditor()}`);
      if (editor) {
        editor.focus();
        editor.select();
      }
    }
  });

  return (
    <div class="spreadsheet-container">
      {/* 公式栏 */}
      <div class="formula-bar">
        <div class="formula-bar-label">fx</div>
        <input
          type="text"
          class="formula-bar-input"
          value={formulaBarValue()}
          onInput={(e) => handleFormulaBarChange(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleFormulaBarConfirm();
            }
          }}
          placeholder="输入公式或值"
        />
        <button class="formula-bar-confirm" onClick={handleFormulaBarConfirm}>
          ✓
        </button>
      </div>

      {/* 表格 */}
      <div class="spreadsheet">
        <div class="spreadsheet-grid">
          {/* 左上角空白单元格 */}
          <div class="corner-cell"></div>

          {/* 列标题 */}
          <div class="column-headers">
            {Array.from({ length: cols() }, (_, i) => (
              <div class="column-header" key={i}>
                {getColumnName(i)}
              </div>
            ))}
          </div>

          {/* 行 */}
          <div class="rows">
            {Array.from({ length: rows() }, (_, rowIndex) => (
              <div class="row" key={rowIndex}>
                {/* 行标题 */}
                <div class="row-header">{rowIndex + 1}</div>

                {/* 单元格 */}
                <div class="cells">
                  {Array.from({ length: cols() }, (_, colIndex) => {
                    const cellId = getCellId(rowIndex, colIndex);
                    const cell = storeService.getCell(cellId);
                    const isSelected = selectedCell() === cellId;
                    const isEditing = activeEditor() === cellId;

                    return (
                      <div
                        class={`cell ${isSelected ? 'selected' : ''} ${getCellStyle(cell)}`}
                        key={colIndex}
                        onClick={() => handleCellClick(cellId)}
                        onDoubleClick={() => handleCellDoubleClick(cellId)}
                        onMouseEnter={() => userService.updateUserCursor(userService.getCurrentUser()!, cellId)}
                      >
                        {isEditing ? (
                          <input
                            id={`editor-${cellId}`}
                            type="text"
                            class="cell-editor"
                            value={formulaBarValue()}
                            onInput={(e) => handleFormulaBarChange(e.currentTarget.value)}
                            onBlur={() => handleEditorBlur(cellId)}
                            onKeyDown={(e) => handleEditorKeyDown(e, cellId)}
                          />
                        ) : (
                          <div class="cell-value">{getCellDisplayValue(cell)}</div>
                        )}

                        {/* 用户光标指示器 */}
                        {userService.getUsers().map((user) => {
                          if (user.cursor === cellId && user.id !== userService.getCurrentUser()!) {
                            return (
                              <div
                                key={user.id}
                                class="user-cursor"
                                style={{ backgroundColor: user.color }}
                                title={user.name}
                              >
                                {user.name.charAt(0)}
                              </div>
                            );
                          }
                          return null;
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Spreadsheet;
