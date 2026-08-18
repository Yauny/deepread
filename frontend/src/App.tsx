import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'

import AppLayout from '@/components/AppLayout'
import { titleForPath } from '@/router'
import HomeView from '@/views/HomeView'
import BooksView from '@/views/BooksView'
import BookAddView from '@/views/BookAddView'
import BookDetailView from '@/views/BookDetailView'
import SettingsView from '@/views/SettingsView'

export default function App() {
  const location = useLocation()

  // 页面标题
  useEffect(() => {
    const title = titleForPath(location.pathname)
    document.title = title ? `${title} · 深读` : '深读 · 思考健身房'
  }, [location.pathname])

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<HomeView />} />
        <Route path="/books" element={<BooksView />} />
        <Route path="/books/add" element={<BookAddView />} />
        <Route path="/books/:id" element={<BookDetailView />} />
        <Route path="/settings" element={<SettingsView />} />
        <Route path="*" element={<HomeView />} />
      </Routes>
    </AppLayout>
  )
}
