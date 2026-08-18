/**
 * 路由表（Hash 模式，react-router-dom v6）
 * 静态托管（GitHub Pages / Vercel / Netlify）无需服务器重写规则。
 * 决策依据：docs/tech-selection.md T5。
 */

export const routeTitles: Record<string, string> = {
  '/': '首页',
  '/books': '书库',
  '/books/add': '添加书籍',
  '/settings': '设置',
}

/** 将路径映射为页面标题（/books/:id 归入书籍详情） */
export function titleForPath(pathname: string): string {
  if (/^\/books\/[^/]+$/.test(pathname)) return '书籍详情'
  return routeTitles[pathname] ?? ''
}
