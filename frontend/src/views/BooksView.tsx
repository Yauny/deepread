import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Empty, Message, Space, Spin, Tabs, Tag } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Book } from '@/store/types'
import { confirmModal, promptModal } from '@/components/dialogs'
import BookCover from '@/components/BookCover'

const tabs = [
  { key: 'deep_reading', label: '深读中' },
  { key: 'pending', label: '待开始' },
  { key: 'mastered', label: '已读透' },
  { key: 'abandoned', label: '已放弃' },
]

export default function BooksView() {
  const navigate = useNavigate()
  const store = createStore()

  const [activeTab, setActiveTab] = useState<string>('deep_reading')
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(false)

  async function load(status: string = activeTab) {
    setLoading(true)
    try {
      setBooks(await store.listBooks(status))
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function openBook(id: string) {
    navigate(`/books/${id}`)
  }

  async function abandonBook(book: Book) {
    try {
      const reason = await promptModal({
        title: `放弃这本书（你已读到第${book.currentLayer}层，输入原因可选）`,
        placeholder: '放弃原因（选填）',
        okText: '放弃',
      })
      if (reason === null) return
      await store.softDeleteBook(book.id, reason ?? '')
      Message.success('已移入"已放弃"')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function restoreBook(book: Book) {
    try {
      await store.restoreBook(book.id)
      Message.success(`《${book.title}》已恢复，进度原样保留`)
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function hardDelete(book: Book) {
    try {
      const ok = await confirmModal({
        title: '彻底删除',
        content: `彻底删除《${book.title}》？连同层记录、闪回、卡住点一并清除，不可恢复。`,
        okText: '彻底删除',
        danger: true,
      })
      if (!ok) return
      await store.hardDeleteBook(book.id)
      Message.success('已彻底删除')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  function statusTagProps(book: Book): { color: string; text: string } {
    if (book.status === 'mastered') return { color: 'green', text: '已读透' }
    if (book.overdueDays && book.overdueDays > 0)
      return { color: 'orange', text: `已逾期${book.overdueDays}天` }
    return {
      color: 'orangered',
      text: book.status === 'deep_reading' ? `第${book.currentLayer}层` : '',
    }
  }

  return (
    <div className="books-page">
      <div className="page-head">
        <h1 className="page-title">书库</h1>
        <Button type="primary" size="large" onClick={() => navigate('/books/add')}>
          ＋ 添加书籍
        </Button>
      </div>

      <Tabs
        className="books-tabs"
        activeTab={activeTab}
        onChange={(key) => {
          setActiveTab(key)
          load(key)
        }}
      >
        {tabs.map((tab) => (
          <Tabs.TabPane key={tab.key} title={tab.label}>
            <Spin loading={loading}>
              <div className="book-grid">
                {books.length === 0 ? (
                  <Empty description={`暂无${tab.label}的书`} />
                ) : (
                  books.map((book) => {
                    const status = statusTagProps(book)
                    return (
                      <Card
                        key={book.id}
                        className="card book-card"
                        hoverable
                        onClick={() => openBook(book.id)}
                      >
                        <div className="book-accent" />
                        <BookCover title={book.title} cover={book.cover} />
                        <div className="book-main">
                          <div className="book-title">
                            <span className="book-title-text">《{book.title}》</span>
                            <Tag
                              color={book.mode === 'light' ? 'arcoblue' : 'green'}
                              style={{ marginLeft: 8 }}
                            >
                              {book.mode === 'light' ? '浅读' : '深耕'}
                            </Tag>
                            {status.text ? (
                              <Tag color={status.color} style={{ marginLeft: 8 }}>
                                {status.text}
                              </Tag>
                            ) : null}
                          </div>
                          {book.author ? <p className="muted">{book.author}</p> : null}
                          {book.status === 'abandoned' && book.abandonedReason ? (
                            <p className="muted">放弃原因：{book.abandonedReason}</p>
                          ) : null}
                        </div>
                        <div className="book-actions">
                          {book.status !== 'abandoned' ? (
                            <Button
                              size="small"
                              onClick={(e) => {
                                e.stopPropagation()
                                abandonBook(book)
                              }}
                            >
                              放弃
                            </Button>
                          ) : (
                            <Space size={8}>
                              <Button
                                size="small"
                                type="primary"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  restoreBook(book)
                                }}
                              >
                                恢复
                              </Button>
                              <Button
                                size="small"
                                status="danger"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  hardDelete(book)
                                }}
                              >
                                彻底删除
                              </Button>
                            </Space>
                          )}
                        </div>
                      </Card>
                    )
                  })
                )}
              </div>
            </Spin>
          </Tabs.TabPane>
        ))}
      </Tabs>
    </div>
  )
}
