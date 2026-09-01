import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Menu, Tooltip } from '@arco-design/web-react'
import {
  IconBook,
  IconCalendar,
  IconCheckCircle,
  IconDashboard,
  IconFile,
  IconFire,
  IconHistory,
  IconMenuFold,
  IconMenuUnfold,
  IconSettings,
  IconStar,
  IconStorage,
} from '@arco-design/web-react/icon'

import { metaForPath } from '@/router'

/**
 * 个人后台管理台外壳（PC 优先）：固定左侧菜单 + 顶栏 + 内容区。
 *
 * 左侧菜单按"投入 → 内容 → 计划 → 回顾 → 设置"扁平铺开十项，无分组标题，
 * 折叠态仅留图标。
 */
const COLLAPSE_KEY = 'zg.admin.sidebar.collapsed'

interface NavItem {
  key: string
  label: string
  icon: ReactNode
}

const MENU: NavItem[] = [
  { key: '/', label: '概览', icon: <IconDashboard /> },
  { key: '/invest', label: '内卷', icon: <IconFire /> },
  { key: '/books', label: '书库', icon: <IconBook /> },
  { key: '/notes', label: '笔记', icon: <IconFile /> },
  { key: '/plans', label: '计划', icon: <IconCalendar /> },
  { key: '/goals', label: '目标', icon: <IconStar /> },
  { key: '/habits', label: '习惯', icon: <IconCheckCircle /> },
  { key: '/retrospect', label: '回顾', icon: <IconStorage /> },
  { key: '/reviews', label: '复盘', icon: <IconHistory /> },
  { key: '/settings', label: '设置', icon: <IconSettings /> },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_KEY) === '1',
  )

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  const meta = useMemo(() => metaForPath(location.pathname), [location.pathname])

  // 子路由高亮归入所属模块（/books/:id → /books），取最长前缀避免误命中
  const activeKey = useMemo(() => {
    const p = location.pathname
    const match = MENU
      .map((i) => i.key)
      .filter((k) => k !== '/' && (p === k || p.startsWith(`${k}/`)))
      .sort((a, b) => b.length - a.length)[0]
    return match ?? '/'
  }, [location.pathname])

  const today = useMemo(
    () =>
      new Date().toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }),
    [],
  )

  return (
    <div className={`admin-shell${collapsed ? ' is-collapsed' : ''}`}>
      <aside className="admin-aside">
        <div className="admin-brand">
          <span className="admin-logo">根</span>
          {!collapsed ? (
            <span className="admin-brand-text">
              <b>扎根</b>
              <em>个人管理台</em>
            </span>
          ) : null}
        </div>

        <Menu
          className="admin-menu"
          theme="light"
          collapse={collapsed}
          selectedKeys={[activeKey]}
          onClickMenuItem={(key) => navigate(key)}
        >
          {MENU.map((item) => (
            <Menu.Item key={item.key}>
              {item.icon}
              {item.label}
            </Menu.Item>
          ))}
        </Menu>

        <button
          type="button"
          className="admin-collapse"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? '展开菜单' : '收起菜单'}
        >
          {collapsed ? <IconMenuUnfold /> : <IconMenuFold />}
          {!collapsed ? <span>收起菜单</span> : null}
        </button>
      </aside>

      <div className="admin-body">
        <header className="admin-topbar">
          <div className="admin-topbar-heading">
            <h1>{meta.title}</h1>
            {meta.desc ? <p>{meta.desc}</p> : null}
          </div>
          <div className="admin-topbar-right">
            <Tooltip content={today}>
              <span className="admin-today">{today}</span>
            </Tooltip>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  )
}
