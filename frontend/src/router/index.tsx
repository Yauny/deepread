/**
 * 路由表（Hash 模式，react-router-dom v6）
 * 静态托管（GitHub Pages / Vercel / Netlify）无需服务器重写规则。
 * 决策依据：docs/tech-selection.md T5。
 * 扎根（Zhagen）5 Tab：今天 / 书库 / ＋捕捉 / 目标 / 我的
 */

export const routeTitles: Record<string, string> = {
  '/': '今天',
  '/books': '书库',
  '/books/add': '添加书籍',
  '/capture': '捕捉',
  '/goals': '目标',
  '/goals/add': '新目标',
  '/settings': '我的',
}

/** 将路径映射为页面标题（/books/:id 归入书籍详情，/goals/:id 归入目标详情） */
export function titleForPath(pathname: string): string {
  if (/^\/books\/[^/]+$/.test(pathname)) return '书籍详情'
  if (/^\/goals\/[^/]+$/.test(pathname)) return '目标详情'
  return routeTitles[pathname] ?? ''
}
