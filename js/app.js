/* ============================================================
 * app.js —— 启动入口
 * 初始化 store → 启动路由 → 按路由分发到各视图渲染
 * 依赖方向见 docs/tech-selection.md §2.3。
 * ============================================================ */

import { createStore } from './store.js';
import { startRouter } from './router.js';
import { renderHome } from './views/home.js';
import { renderBooks } from './views/books.js';
import { renderBookAdd } from './views/bookAdd.js';
import { renderBookDetail } from './views/bookDetail.js';
import { renderSettings } from './views/settings.js';

const store = createStore({ storage: localStorage });

const mount = document.getElementById('app');

/** 路由表：name → 渲染函数 */
const routes = {
  home: renderHome,
  books: renderBooks,
  'book-add': renderBookAdd,
  'book-detail': renderBookDetail,
  settings: renderSettings,
};

function render(route) {
  const fn = routes[route.name] ?? renderHome;
  mount.innerHTML = '';
  fn(mount, store, route.params);
}

// TODO(Day 1, 任务 1.10)：底部导航高亮（根据 route.name 切换 .active）
startRouter(render);
