/* ============================================================
 * views/bookDetail.js —— 书籍详情（核心视图）
 * 五层 Tab + 闪回记录区 + 卡住点区；读透后展示"毕业证书"
 * 规则见 PRD 4.2/4.3/4.4/4.8 与 docs/task-breakdown.md Day 2-4。
 * ============================================================ */

/**
 * 渲染书籍详情。
 * @param {HTMLElement} mount 挂载点（#app）
 * @param {import('../store.js').Store} store
 * @param {{id: string}} params 路由参数
 */
export function renderBookDetail(mount, store, { id }) {
  // TODO(Day 2-4)：
  //   - 读透书 → 毕业证书视图（跨度/四层/闪回/讲稿/落款）
  //   - 未读透 → 顶部：卡住横幅 + 五层 Tab + 当前层编辑区 + 闪回记录区
  //   - L1 锁定（满 3 本警告）、层解锁、只读定格、教出层"这句我讲不明白"
  mount.innerHTML = '<div class="card"><h2>书籍详情</h2><p class="muted">开发中（Day 2-4）</p></div>';
}
