import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  IconHome,
  IconBook,
  IconPlus,
  IconStar,
  IconUser,
} from '@arco-design/web-react/icon'

/**
 * 扎根（Zhagen）应用壳：移动端优先，底部 5 Tab；桌面端左侧边栏全导航。
 * 今天 / 书库 / ＋捕捉（中心突出）/ 目标 / 我的（PRD §4.2）
 * onboarding 页不套壳（全屏三步引导）。
 */
const NAV_ITEMS = [
  { key: '/', label: '今天', icon: <IconHome /> },
  { key: '/books', label: '书库', icon: <IconBook /> },
  { key: '/capture', label: '捕捉', icon: <IconPlus />, center: true },
  { key: '/goals', label: '目标', icon: <IconStar /> },
  { key: '/settings', label: '我的', icon: <IconUser /> },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // onboarding 全屏引导：不套壳
  if (location.pathname === '/onboarding') return <>{children}</>

  // 子路由高亮归入对应 Tab
  const activeKey = location.pathname.startsWith('/books')
    ? '/books'
    : location.pathname.startsWith('/goals')
      ? '/goals'
      : location.pathname

  const nav = (item: (typeof NAV_ITEMS)[number]) => (
    <a
      key={item.key}
      className={
        activeKey === item.key ? 'tab-item active' : item.center ? 'tab-item center' : 'tab-item'
      }
      onClick={() => navigate(item.key)}
    >
      <span className="tab-icon">{item.icon}</span>
      <span className="tab-label">{item.label}</span>
    </a>
  )

  return (
    <div className="zg-shell">
      {isMobile ? (
        <>
          <header className="zg-topbar">
            <div className="zg-brand">
              <span className="zg-logo">根</span>
              <span className="zg-name">扎根</span>
            </div>
            <span className="zg-topbar-sub muted">每天深一点点</span>
          </header>

          <main className="zg-main">{children}</main>

          <nav className="zg-tabbar">{NAV_ITEMS.map(nav)}</nav>
        </>
      ) : (
        <>
          <aside className="zg-sidebar">
            <div className="zg-brand">
              <span className="zg-logo">根</span>
              <span className="zg-name">扎根</span>
            </div>
            <nav className="zg-sidebar-nav">{NAV_ITEMS.map(nav)}</nav>
            <span className="zg-sidebar-foot muted">每天深一点点</span>
          </aside>

          <main className="zg-main">{children}</main>
        </>
      )}
    </div>
  )
}
