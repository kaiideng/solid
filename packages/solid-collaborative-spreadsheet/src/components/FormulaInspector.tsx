import { createSignal, createEffect } from 'solid-js';
import { StoreService } from '../services/store';
import { Spreadsheet } from './Spreadsheet';
import { FormulaDependency } from '../types';
import './FormulaInspector.css';

const FormulaInspector = () => {
  const [selectedCell, setSelectedCell] = createSignal<string | null>(null);
  const [dependencies, setDependencies] = createSignal<FormulaDependency[]>([]);
  const [dependents, setDependents] = createSignal<FormulaDependency[]>([]);
  const [hasCircularReference, setHasCircularReference] = createSignal(false);

  const storeService = StoreService.getInstance();

  createEffect(() => {
    // 监听选中单元格变化
    const handleCellSelect = (cellId: string | null) => {
      setSelectedCell(cellId);
      if (cellId) {
        const cell = storeService.getCell(cellId);
        if (cell?.isFormula) {
          setDependencies(storeService.getDependencies(cellId));
          setDependents(storeService.getDependents(cellId));
          setHasCircularReference(storeService.hasCircularReference(cellId));
        } else {
          setDependencies([]);
          setDependents([]);
          setHasCircularReference(false);
        }
      }
    };

    // 这里需要从Spreadsheet组件获取选中单元格的变化
    // 由于Solid的组件通信方式，我们可以使用事件或者共享状态
    // 这里暂时使用定时器模拟，实际应该使用更优雅的方式
    const interval = setInterval(() => {
      const spreadsheet = document.querySelector('.spreadsheet');
      if (spreadsheet) {
        const selected = spreadsheet.querySelector('.cell.selected');
        if (selected) {
          // 这里需要从单元格中获取cellId，实际实现中应该存储在data属性中
          handleCellSelect('A1'); // 模拟选中A1
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  });

  return (
    <div class="formula-inspector">
      <div class="component-header">公式检查器</div>
      <div class="component-content">
        {!selectedCell() ? (
          <div class="no-selection">请选择一个包含公式的单元格</div>
        ) : (
          <>
            {hasCircularReference() && (
              <div class="circular-reference-warning">
                ⚠️ 检测到循环引用
              </div>
            )}

            <div class="inspector-section">
              <div class="section-title">依赖项</div>
              {dependencies().length === 0 ? (
                <div class="no-items">无依赖项</div>
              ) : (
                <ul class="items-list">
                  {dependencies().map((dep) => (
                    <li class="item" key={dep.cellId}>
                      <span class="cell-id">{dep.cellId}</span>
                      <span class="cell-value">{dep.value}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div class="inspector-section">
              <div class="section-title">被依赖项</div>
              {dependents().length === 0 ? (
                <div class="no-items">无被依赖项</div>
              ) : (
                <ul class="items-list">
                  {dependents().map((dep) => (
                    <li class="item" key={dep.cellId}>
                      <span class="cell-id">{dep.cellId}</span>
                      <span class="cell-value">{dep.value}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default FormulaInspector;
