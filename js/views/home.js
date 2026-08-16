/* ============================================================
 * views/home.js —— 首页看板
 * 主卡"今日聚焦"三级优先级 + 条件性辅卡（闪回提醒 / 卡住警告）
 * 规则见 PRD 4.5 与 docs/state-machine.md §3.2。
 * ============================================================ */

/**
 * 渲染首页。
 * @param {HTMLElement} mount 挂载点（#app）
 * @param {import('../store.js').Store} store
 */
export function renderHome(mount, store) {
  // TODO(Day 4, 任务 4.1-4.2)：
  //   1) 今日聚焦：有到期闪回的书(立即复习) > 深读中第一本(继续阅读) > 待开始第一本(开始阅读)
  //   2) 辅卡：闪回提醒（所有到期未逾期 7 天，每条 [立即复习]）
  //   3) 辅卡：未解决卡住点 > 0 → "有X个问题待解决" [去看看]
  mount.innerHTML = '<div class="card"><h2>今日聚焦</h2><p class="muted">开发中（Day 4）</p></div>';
}
