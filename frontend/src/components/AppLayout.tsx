import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Layout, Menu } from '@arco-design/web-react'
import {
  IconHome,
  IconBook,
  IconSettings,
} from '@arco-design/web-react/icon'

const { Sider, Content } = Layout

const NAV_ITEMS = [
  { key: '/', label: '首页', icon: <IconHome /> },
  { key: '/books', label: '书库', icon: <IconBook /> },
  { key: '/settings', label: '设置', icon: <IconSettings /> },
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

  // /books/:id 也高亮「书库」
  const activeKey = location.pathname.startsWith('/books') ? '/books' : location.pathname

  return (
    <div className="layout">
      {!isMobile && (
        <Sider className="layout-side" width={220}>
          <div className="side-brand">
            <span className="side-logo">📖</span>
            <div>
              <div className="side-title">深读</div>
              <div className="side-tag">思考健身房</div>
            </div>
          </div>
          <Menu
            className="side-nav"
            selectedKeys={[activeKey]}
            onClickMenuItem={(key) => navigate(key)}
          >
            {NAV_ITEMS.map((item) => (
              <Menu.Item key={item.key}>
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </Menu.Item>
            ))}
          </Menu>
          <div className="side-foot muted">本地数据 · 无需登录</div>
        </Sider>
      )}

      <Content className="layout-main">{children}</Content>

      {isMobile && (
        <nav className="mobile-nav">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.key}
              className={activeKey === item.key ? 'active' : ''}
              onClick={() => navigate(item.key)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      )}
    </div>
  )
}
