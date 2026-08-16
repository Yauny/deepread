/* ============================================================
 * views/books.js —— 书库（四 Tab）
 * 深读中 / 待开始 / 已读透 / 已放弃
 * 规则见 PRD 4.1 与 docs/task-breakdown.md §3.3。
 * ============================================================ */

/**
 * 渲染书库。
 * @param {HTMLElement} mount 挂载点（#app）
 * @param {import('../store.js').Store} store
 */
export function renderBooks(mount, store) {
  // TODO(Day 1, 任务 1.7-1.9)：
  //   四 Tab 切换；每本书卡片（书名/作者/进度/逾期警告）；操作：放弃/恢复/彻底删除
  mount.innerHTML = '<div class="card"><h2>书库</h2><p class="muted">开发中（Day 1）</p></div>';
}
