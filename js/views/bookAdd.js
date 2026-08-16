/* ============================================================
 * views/bookAdd.js —— 添加书籍
 * 仅两个字段：书名（必填）+ 作者（选填）；满 3 本拦截
 * 规则见 PRD 4.1。
 * ============================================================ */

/**
 * 渲染添加书籍页。
 * @param {HTMLElement} mount 挂载点（#app）
 * @param {import('../store.js').Store} store
 */
export function renderBookAdd(mount, store) {
  // TODO(Day 1, 任务 1.8)：
  //   表单（书名/作者）+ 提交 → store.addBook；LIMIT_REACHED 时 toast 提示
  //   "深耕一本书再开启下一本吧，你已同时深读3本"
  mount.innerHTML = '<div class="card"><h2>添加书籍</h2><p class="muted">开发中（Day 1）</p></div>';
}
