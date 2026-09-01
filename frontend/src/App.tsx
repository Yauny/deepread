import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Spin } from '@arco-design/web-react'

import AppLayout from '@/components/AppLayout'
import { titleForPath } from '@/router'

// 路由级 code-split：外壳（AppLayout）同步加载，各管理页按需下载
const OverviewView = lazy(() => import('@/views/admin/OverviewView'))
const InvestView = lazy(() => import('@/views/admin/InvestView'))
const BooksAdminView = lazy(() => import('@/views/admin/BooksAdminView'))
const NotesAdminView = lazy(() => import('@/views/admin/NotesAdminView'))
const PlansView = lazy(() => import('@/views/admin/PlansView'))
const GoalsAdminView = lazy(() => import('@/views/admin/GoalsAdminView'))
const HabitsAdminView = lazy(() => import('@/views/admin/HabitsAdminView'))
const RetrospectView = lazy(() => import('@/views/admin/RetrospectView'))
const ReviewsAdminView = lazy(() => import('@/views/admin/ReviewsAdminView'))
const SettingsAdminView = lazy(() => import('@/views/admin/SettingsAdminView'))
const BookAddView = lazy(() => import('@/views/BookAddView'))
const BookDetailView = lazy(() => import('@/views/BookDetailView'))

/** 页面级加载占位 */
function PageLoading() {
  return (
    <div className="admin-page-loading">
      <Spin />
    </div>
  )
}

export default function App() {
  const location = useLocation()

  // 页面标题
  useEffect(() => {
    const title = titleForPath(location.pathname)
    document.title = title ? `${title} · 扎根` : '扎根 · 个人管理台'
  }, [location.pathname])

  return (
    <AppLayout>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<OverviewView />} />
          <Route path="/invest" element={<InvestView />} />
          <Route path="/books" element={<BooksAdminView />} />
          <Route path="/books/add" element={<BookAddView />} />
          <Route path="/books/:id" element={<BookDetailView />} />
          <Route path="/notes" element={<NotesAdminView />} />
          <Route path="/plans" element={<PlansView />} />
          <Route path="/goals" element={<GoalsAdminView />} />
          <Route path="/habits" element={<HabitsAdminView />} />
          <Route path="/retrospect" element={<RetrospectView />} />
          <Route path="/reviews" element={<ReviewsAdminView />} />
          <Route path="/settings" element={<SettingsAdminView />} />
          {/* 兼容旧链接：/system → /settings */}
          <Route path="/system" element={<Navigate to="/settings" replace />} />
          <Route path="*" element={<OverviewView />} />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}
