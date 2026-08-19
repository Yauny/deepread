import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import AppLayout from '@/components/AppLayout'
import { titleForPath } from '@/router'
import { createStore } from '@/store/store'
import TodayView from '@/views/TodayView'
import BooksView from '@/views/BooksView'
import BookAddView from '@/views/BookAddView'
import BookDetailView from '@/views/BookDetailView'
import CaptureView from '@/views/CaptureView'
import GoalsView from '@/views/GoalsView'
import GoalDetailView from '@/views/GoalDetailView'
import SettingsView from '@/views/SettingsView'
import OnboardingView, { ONBOARDING_KEY } from '@/views/OnboardingView'

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()

  // 页面标题
  useEffect(() => {
    const title = titleForPath(location.pathname)
    document.title = title ? `${title} · 扎根` : '扎根 · 每天深一点点'
  }, [location.pathname])

  // onboarding（Z22）：空库首访进三步引导；跳过标记后不再打扰
  useEffect(() => {
    if (location.pathname === '/onboarding') return
    if (localStorage.getItem(ONBOARDING_KEY)) return
    const store = createStore()
    void store
      .onboardingStatus()
      .then((s) => {
        if (s.needed) navigate('/onboarding', { replace: true })
      })
      .catch(() => {
        /* 后端不可达不阻塞使用 */
      })
  }, [location.pathname, navigate])

  return (
    <AppLayout>
      <Routes>
        <Route path="/onboarding" element={<OnboardingView />} />
        <Route path="/" element={<TodayView />} />
        <Route path="/books" element={<BooksView />} />
        <Route path="/books/add" element={<BookAddView />} />
        <Route path="/books/:id" element={<BookDetailView />} />
        <Route path="/capture" element={<CaptureView />} />
        <Route path="/goals" element={<GoalsView />} />
        <Route path="/goals/:id" element={<GoalDetailView />} />
        <Route path="/settings" element={<SettingsView />} />
        <Route path="*" element={<TodayView />} />
      </Routes>
    </AppLayout>
  )
}
