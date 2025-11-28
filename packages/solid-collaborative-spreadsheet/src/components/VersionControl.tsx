import { createSignal, createEffect } from 'solid-js';
import { StoreService } from '../services/store';
import { Version, Branch } from '../types';
import './VersionControl.css';

const VersionControl = () => {
  const [versions, setVersions] = createSignal<Version[]>([]);
  const [branches, setBranches] = createSignal<Branch[]>([]);
  const [currentBranch, setCurrentBranch] = createSignal<string>('main');
  const [showCompare, setShowCompare] = createSignal(false);
  const [compareVersion, setCompareVersion] = createSignal<string | null>(null);

  const storeService = StoreService.getInstance();

  createEffect(() => {
    // 监听版本变化
    const updateVersions = () => {
      setVersions(storeService.getVersions());
    };

    // 监听分支变化
    const updateBranches = () => {
      setBranches(storeService.getBranches());
      setCurrentBranch(storeService.getCurrentBranch());
    };

    storeService.on('versions-changed', updateVersions);
    storeService.on('branches-changed', updateBranches);

    updateVersions();
    updateBranches();

    return () => {
      storeService.off('versions-changed', updateVersions);
      storeService.off('branches-changed', updateBranches);
    };
  });

  // 切换分支
  const switchBranch = (branchName: string) => {
    storeService.switchBranch(branchName);
  };

  // 创建新分支
  const createBranch = () => {
    const branchName = prompt('请输入分支名称:');
    if (branchName && branchName.trim()) {
      storeService.createBranch(branchName.trim());
    }
  };

  // 回溯版本
  const revertToVersion = (versionId: string) => {
    if (confirm('确定要回溯到这个版本吗？当前未保存的更改将丢失。')) {
      storeService.revertToVersion(versionId);
    }
  };

  // 比较版本
  const compareToVersion = (versionId: string) => {
    setCompareVersion(versionId);
    setShowCompare(true);
  };

  // 格式化时间
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <div class="version-control">
      <div class="component-header">版本控制</div>
      <div class="component-content">
        {/* 分支管理 */}
        <div class="branch-section">
          <div class="section-title">分支</div>
          <div class="branch-list">
            {branches().map((branch) => (
              <div
                class={`branch-item ${branch.name === currentBranch() ? 'current' : ''}`}
                key={branch.name}
                onClick={() => switchBranch(branch.name)}
              >
                <div class="branch-name">{branch.name}</div>
                <div class="branch-commit">{branch.lastCommit}</div>
              </div>
            ))}
          </div>
          <button class="create-branch-btn" onClick={createBranch}>
            + 新建分支
          </button>
        </div>

        {/* 版本列表 */}
        <div class="version-section">
          <div class="section-title">版本历史</div>
          <div class="version-list">
            {versions().length === 0 ? (
              <div class="no-versions">暂无版本记录</div>
            ) : (
              versions().map((version) => (
                <div class="version-item" key={version.id}>
                  <div class="version-info">
                    <div class="version-id">{version.id.slice(0, 8)}</div>
                    <div class="version-time">{formatTime(version.timestamp)}</div>
                    <div class="version-author">{version.author}</div>
                  </div>
                  <div class="version-actions">
                    <button
                      class="action-btn revert"
                      onClick={() => revertToVersion(version.id)}
                      title="回溯到此版本"
                    >
                      ↶
                    </button>
                    <button
                      class="action-btn compare"
                      onClick={() => compareToVersion(version.id)}
                      title="与当前版本比较"
                    >
                      ≡
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 版本比较 */}
        {showCompare() && compareVersion() && (
          <div class="compare-modal">
            <div class="compare-header">
              <h3>版本比较</h3>
              <button class="close-btn" onClick={() => setShowCompare(false)}>
                ×
              </button>
            </div>
            <div class="compare-content">
              <p>比较功能正在开发中...</p>
              <p>版本: {compareVersion()?.slice(0, 8)}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VersionControl;
