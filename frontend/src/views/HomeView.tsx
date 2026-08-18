import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Empty, Message, Space, Spin } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Dashboard } from '@/store/types'

function layerLabel(layer: number): string {
  return layer <= 4 ? `第${layer}层` : '教出层'
}

export default function HomeView() {
  const navigate = useNavigate()
  const [data, setData] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const store = createStore()
    let cancelled = false
    ;(async () => {
      try {
        const result = await store.dashboard()
        if (!cancelled) setData(result)
      } catch (e) {
        if (e instanceof StoreError) Message.error(e.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const focus = data?.focus

  return (
    <Spin loading={loading}>
      <div className="page-head">
        <h1>今日聚焦</h1>
      </div>

      {focus?.book && (
        <Card
          className="focus-card"
          hoverable
          onClick={() => navigate(`/books/${focus.book!.id}`)}
          title={focus.type === 'recall_due' ? '⏰ 闪回到期' : '📖 今日聚焦'}
        >
          <p className="focus-title">《{focus.book.title}》</p>
          <p className="muted">
            {focus.type === 'recall_due'
              ? `第${focus.recall?.round}次闪回已到期，趁记忆还在，写个例子吧`
              : focus.type === 'continue_reading'
                ? `${layerLabel(focus.book.currentLayer)} 进行中`
                : '一本新书，动笔即开始'}
          </p>
          <Button
            type="primary"
            style={{ marginTop: 12 }}
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/books/${focus.book!.id}`)
            }}
          >
            {focus.action === 'review'
              ? '立即复习'
              : focus.action === 'continue'
                ? '继续阅读'
                : focus.action === 'start'
                  ? '开始阅读'
                  : ''}
          </Button>
        </Card>
      )}

      {!focus?.book && !loading && (
        <div style={{ textAlign: 'center' }}>
          <Empty description="书库空空如也，去添加第一本书吧" />
          <Button type="primary" onClick={() => navigate('/books/add')}>
            添加书籍
          </Button>
        </div>
      )}

      {data && data.dueRecalls.length > 0 && (
        <Card title="⏰ 闪回提醒">
          {data.dueRecalls.map((r) => (
            <div key={r.bookId} className="sub-item">
              <div>
                <p>《{r.bookTitle}》第{r.round}次闪回已到期</p>
                <p className="muted">趁记忆还在，写个例子吧</p>
              </div>
              <Button
                size="small"
                type="outline"
                onClick={() => navigate(`/books/${r.bookId}`)}
              >
                立即复习
              </Button>
            </div>
          ))}
        </Card>
      )}

      {data && data.openStuckCount > 0 && (
        <Card title="⚠️ 卡住警告">
          <div className="sub-item">
            <Space size={12}>
              <p>有{data.openStuckCount}个问题待解决</p>
              <Button size="small" onClick={() => navigate('/books')}>
                去看看
              </Button>
            </Space>
          </div>
        </Card>
      )}
    </Spin>
  )
}
