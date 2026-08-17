import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

/**
 * Hash 路由（createWebHashHistory）：
 * 静态托管（GitHub Pages / Vercel / Netlify）无需服务器重写规则。
 * 决策依据：docs/tech-selection.md T5。
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '首页' },
  },
  {
    path: '/books',
    name: 'books',
    component: () => import('@/views/BooksView.vue'),
    meta: { title: '书库' },
  },
  {
    path: '/books/add',
    name: 'book-add',
    component: () => import('@/views/BookAddView.vue'),
    meta: { title: '添加书籍' },
  },
  {
    path: '/books/:id',
    name: 'book-detail',
    component: () => import('@/views/BookDetailView.vue'),
    meta: { title: '书籍详情' },
    props: true,
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: '设置' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${String(to.meta.title)} · 深读` : '深读 · 思考健身房'
})

export default router
