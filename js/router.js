/* ============================================================
 * router.js —— Hash 路由（零依赖）
 * 路由表：
 *   #/              首页看板     → views/home.js
 *   #/books         书库         → views/books.js
 *   #/books/add     添加书籍     → views/bookAdd.js
 *   #/books/:id     书籍详情     → views/bookDetail.js
 *   #/settings      设置         → views/settings.js
 * 实现契约见 docs/tech-selection.md T5。
 * ============================================================ */

/**
 * 解析当前 hash 为路由对象。
 * @returns {{name: string, params: Object<string,string>}}
 *   例：#/books/abc → { name: 'book-detail', params: { id: 'abc' } }
 */
export function parseHash(hash = location.hash) {
  // TODO：按上表解析；未知路由回退 home
  return { name: 'home', params: {} };
}

/**
 * 启动路由：注册 hashchange 监听，初始渲染一次。
 * @param {(route: {name: string, params: Object}) => void} render 渲染回调
 * @returns {() => void} 取消监听的清理函数
 */
export function startRouter(render) {
  // TODO：window.addEventListener('hashchange', ...) + 首次 render(parseHash())
  return () => {};
}
