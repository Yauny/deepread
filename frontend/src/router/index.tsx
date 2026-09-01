/**
 * 路由表与页面元信息（Hash 模式，react-router-dom v6）
 * 静态托管无需服务器重写规则。决策依据：docs/tech-selection.md T5。
 *
 * 形态：个人后台管理台（PC 优先）——按"投入 → 内容 → 计划 → 回顾 → 系统"展开。
 * 每个路由带 title + desc：侧栏菜单用 title，顶栏用 desc 做副标题。
 */

export interface RouteMeta {
  title: string
  desc: string
}

export const routeMeta: Record<string, RouteMeta> = {
  '/': { title: '概览', desc: '一屏看清在读书、待办闪回与本周沉淀' },
  '/invest': { title: '内卷', desc: '每日专注投入统计 · 番茄钟与时间卷' },
  '/books': { title: '书库', desc: '书籍台账：状态、进度、逾期与批量维护' },
  '/books/add': { title: '添加书籍', desc: '录入一本新书，浅读或深耕' },
  '/notes': { title: '笔记', desc: '闪念与问题池：检索、编辑、毕业、清理' },
  '/plans': { title: '计划', desc: '周计划与日历视图：今日卷什么' },
  '/goals': { title: '目标', desc: '目标进度、步骤与三问回顾' },
  '/habits': { title: '习惯', desc: '习惯台账与打卡记录回看' },
  '/retrospect': { title: '回顾', desc: '日 / 周 / 月快照：回看自己' },
  '/reviews': { title: '复盘', desc: '每日反思与周月回顾归档' },
  '/settings': { title: '设置', desc: '偏好、导入导出、数据维护' },
}

const FALLBACK: RouteMeta = { title: '管理台', desc: '' }

/** 将路径映射为页面元信息（/books/:id 归入书籍详情，/goals/:id 归入目标详情） */
export function metaForPath(pathname: string): RouteMeta {
  if (routeMeta[pathname]) return routeMeta[pathname]
  if (/^\/books\/[^/]+$/.test(pathname)) {
    return { title: '书籍详情', desc: '五层输出、闪回与卡住点' }
  }
  if (/^\/goals\/[^/]+$/.test(pathname)) {
    return { title: '目标详情', desc: '步骤推进与三问回顾' }
  }
  return FALLBACK
}

/** 兼容旧签名：只取标题 */
export function titleForPath(pathname: string): string {
  return metaForPath(pathname).title
}
