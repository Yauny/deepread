/* ============================================================
 * views/settings.js —— 设置（P2）
 * 重置所有数据（二次确认）/ 导出 JSON / 导入 JSON（校验）
 * 规则见 PRD 4.7 与 docs/database-design.md §5。
 * ============================================================ */

/**
 * 渲染设置页。
 * @param {HTMLElement} mount 挂载点（#app）
 * @param {import('../store.js').Store} store
 */
export function renderSettings(mount, store) {
  // TODO(Day 4, 任务 4.7)：
  //   导出 → Blob 下载 deepread-backup-YYYYMMDD.json
  //   导入 → <input type="file"> 读取 → store.importData → 结果 toast
  //   重置 → confirmDialog 二次确认 → store.resetAll
  mount.innerHTML = '<div class="card"><h2>设置</h2><p class="muted">开发中（Day 4）</p></div>';
}
