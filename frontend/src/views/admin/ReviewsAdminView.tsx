import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Button,
  Empty,
  Input,
  Message,
  Modal,
  Radio,
  Space,
  Table,
  Tabs,
  Tag,
} from '@arco-design/web-react'
import type { ColumnProps } from '@arco-design/web-react/es/Table'

import { createStore, StoreError } from '@/store/store'
import type { Reflection, Review, ReviewNextDue } from '@/store/types'

function formatDate(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 10)
}

function formatTime(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 16).replace('T', ' ')
}

const MOOD_TEXT = ['', '低落', '平淡', '还行', '不错', '很棒']

/** 解析周/月回顾 answers JSON */
function parseAnswers(raw: string): string[] {
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.map((s) => String(s)) : []
  } catch {
    return []
  }
}

/** 默认每日反思（今天） */
function todayStr(): string {
  const d = new Date()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export default function ReviewsAdminView() {
  const store = createStore()

  // ---- 每日反思 ----
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [refLoading, setRefLoading] = useState(false)
  const [refVisible, setRefVisible] = useState(false)
  const [refForm, setRefForm] = useState({
    refDate: todayStr(),
    mood: '3',
    highlight: '',
    tomorrowSmall: '',
    harvest: '',
    stuck: '',
  })
  const [refSaving, setRefSaving] = useState(false)

  // ---- 周/月回顾 ----
  const [reviewType, setReviewType] = useState<'weekly' | 'monthly'>('weekly')
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewLoading, setReviewLoading] = useState(false)
  const [next, setNext] = useState<ReviewNextDue | null>(null)
  const [reviewVisible, setReviewVisible] = useState(false)
  const [answers, setAnswers] = useState<string[]>([])
  const [reviewSaving, setReviewSaving] = useState(false)

  const loadReflections = useCallback(async () => {
    setRefLoading(true)
    try {
      setReflections(await store.listReflections(200))
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setRefLoading(false)
    }
  }, [store])

  useEffect(() => {
    void loadReflections()
  }, [loadReflections])

  const loadReviews = useCallback(async () => {
    setReviewLoading(true)
    try {
      const res = await store.listReviews(reviewType)
      setReviews(res.items)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setReviewLoading(false)
    }
  }, [store, reviewType])

  useEffect(() => {
    void loadReviews()
  }, [loadReviews])

  const refRows = useMemo(
    () => [...reflections].sort((a, b) => (a.refDate < b.refDate ? 1 : -1)),
    [reflections],
  )

  const reviewRows = useMemo(
    () => [...reviews].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [reviews],
  )

  // ---- 提交每日反思 ----
  async function submitReflection() {
    if (!refForm.highlight.trim() && !refForm.tomorrowSmall.trim()) {
      Message.warning('至少写一句高光或明天小事')
      return
    }
    setRefSaving(true)
    try {
      await store.submitReflection({
        refDate: refForm.refDate,
        mood: Number(refForm.mood),
        highlight: refForm.highlight.trim(),
        tomorrowSmall: refForm.tomorrowSmall.trim(),
        harvest: refForm.harvest.trim(),
        stuck: refForm.stuck.trim(),
      })
      Message.success('反思已记录')
      setRefVisible(false)
      setRefForm({
        refDate: todayStr(),
        mood: '3',
        highlight: '',
        tomorrowSmall: '',
        harvest: '',
        stuck: '',
      })
      await loadReflections()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setRefSaving(false)
    }
  }

  // ---- 开始新一周/月回顾 ----
  async function startReview() {
    try {
      const n = await store.reviewNext(reviewType)
      setNext(n)
      setAnswers(n.questions.map(() => ''))
      setReviewVisible(true)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function submitReview() {
    if (!next) return
    const filled = answers.filter((a) => a.trim()).length
    if (filled < 2) {
      Message.warning('至少回答两问')
      return
    }
    setReviewSaving(true)
    try {
      await store.submitReview(reviewType, answers.map((a) => a.trim()))
      Message.success(`${reviewType === 'weekly' ? '周' : '月'}回顾已归档`)
      setReviewVisible(false)
      await loadReviews()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setReviewSaving(false)
    }
  }

  const refColumns: ColumnProps<Reflection>[] = [
    {
      title: '日期',
      dataIndex: 'refDate',
      width: 110,
      sorter: (a, b) => (a.refDate < b.refDate ? -1 : 1),
      render: (_col, r) => <span className="cell-main">{r.refDate}</span>,
    },
    {
      title: '心情',
      dataIndex: 'mood',
      width: 80,
      render: (_col, r) => (
        <Tag color={r.mood >= 4 ? 'green' : r.mood <= 2 ? 'red' : 'arcoblue'}>
          {MOOD_TEXT[r.mood] ?? r.mood}
        </Tag>
      ),
    },
    {
      title: '高光',
      dataIndex: 'highlight',
      render: (_col, r) => (
        <div>
          <div className="cell-main" style={{ whiteSpace: 'pre-wrap' }}>
            {r.highlight || '—'}
          </div>
          {r.tomorrowSmall ? <div className="cell-sub">明天小事：{r.tomorrowSmall}</div> : null}
        </div>
      ),
    },
    {
      title: '记录时间',
      dataIndex: 'createdAt',
      width: 150,
      render: (_col, r) => formatTime(r.createdAt),
    },
  ]

  const reviewColumns: ColumnProps<Review>[] = [
    {
      title: '期数',
      dataIndex: 'createdAt',
      width: 140,
      render: (_col, r) => (
        <span className="cell-main">
          {reviewType === 'weekly' ? '周回顾' : '月回顾'} · {formatDate(r.createdAt)}
        </span>
      ),
    },
    {
      title: '回答',
      dataIndex: 'answers',
      render: (_col, r) => {
        const list = parseAnswers(r.answers)
        if (!list.length) return <span className="muted">—</span>
        return (
          <div className="review-answers">
            {list.map((a, i) => (
              <div key={i} className="review-answer">
                {a || '（未作答）'}
              </div>
            ))}
          </div>
        )
      },
    },
    {
      title: '归档时间',
      dataIndex: 'createdAt',
      width: 150,
      render: (_col, r) => formatTime(r.createdAt),
    },
  ]

  return (
    <div className="admin-page">
      <Tabs activeTab={reviewType} onChange={(k) => setReviewType(k as 'weekly' | 'monthly')}>
        <Tabs.TabPane key="weekly" title="周回顾">
          <div className="admin-toolbar">
            <div className="admin-toolbar-spacer" />
            <Space size={8}>
              <span className="muted">共 {reviewRows.length} 期</span>
              <Button size="small" onClick={() => void loadReviews()}>
                刷新
              </Button>
            </Space>
            <Button type="primary" onClick={() => void startReview()}>
              ＋ 写本周回顾
            </Button>
          </div>
          <div className="admin-panel">
            <Table
              className="admin-table"
              rowKey="id"
              data={reviewRows}
              columns={reviewColumns}
              loading={reviewLoading}
              pagination={{ pageSize: 10 }}
              noDataElement={
                <div className="admin-empty">
                  <Empty description="还没有周回顾，写一期试试" />
                </div>
              }
            />
          </div>
        </Tabs.TabPane>
        <Tabs.TabPane key="monthly" title="月回顾">
          <div className="admin-toolbar">
            <div className="admin-toolbar-spacer" />
            <Space size={8}>
              <span className="muted">共 {reviewRows.length} 期</span>
              <Button size="small" onClick={() => void loadReviews()}>
                刷新
              </Button>
            </Space>
            <Button type="primary" onClick={() => void startReview()}>
              ＋ 写本月回顾
            </Button>
          </div>
          <div className="admin-panel">
            <Table
              className="admin-table"
              rowKey="id"
              data={reviewRows}
              columns={reviewColumns}
              loading={reviewLoading}
              pagination={{ pageSize: 10 }}
              noDataElement={
                <div className="admin-empty">
                  <Empty description="还没有月回顾" />
                </div>
              }
            />
          </div>
        </Tabs.TabPane>
        <Tabs.TabPane key="daily" title="每日反思">
          <div className="admin-toolbar">
            <div className="admin-toolbar-spacer" />
            <Space size={8}>
              <span className="muted">共 {refRows.length} 天</span>
              <Button size="small" onClick={() => void loadReflections()}>
                刷新
              </Button>
            </Space>
            <Button type="primary" onClick={() => setRefVisible(true)}>
              ＋ 记一次反思
            </Button>
          </div>
          <div className="admin-panel">
            <Table
              className="admin-table"
              rowKey="id"
              data={refRows}
              columns={refColumns}
              loading={refLoading}
              pagination={{ pageSize: 10, sizeCanChange: true, sizeOptions: [10, 20, 50] }}
              noDataElement={
                <div className="admin-empty">
                  <Empty description="还没有反思记录，从今天开始" />
                </div>
              }
            />
          </div>
        </Tabs.TabPane>
      </Tabs>

      {/* 每日反思 */}
      <Modal
        visible={refVisible}
        title="每日反思"
        okText="记下"
        cancelText="取消"
        confirmLoading={refSaving}
        onOk={() => void submitReflection()}
        onCancel={() => setRefVisible(false)}
        unmountOnExit
      >
        <div className="admin-form">
          <div className="admin-form-row">
            <div className="admin-form-item" style={{ width: 150 }}>
              <label>日期</label>
              <Input value={refForm.refDate} onChange={(v) => setRefForm((f) => ({ ...f, refDate: v }))} />
            </div>
            <div className="admin-form-item">
              <label>心情</label>
              <Radio.Group
                value={refForm.mood}
                onChange={(v) => setRefForm((f) => ({ ...f, mood: String(v) }))}
                type="button"
                size="small"
              >
                {[1, 2, 3, 4, 5].map((m) => (
                  <Radio key={m} value={String(m)}>
                    {MOOD_TEXT[m]}
                  </Radio>
                ))}
              </Radio.Group>
            </div>
          </div>
          <div className="admin-form-item">
            <label>今天的高光</label>
            <Input.TextArea
              value={refForm.highlight}
              onChange={(v) => setRefForm((f) => ({ ...f, highlight: v }))}
              autoSize={{ minRows: 2, maxRows: 4 }}
              placeholder="今天最值得记住的一件事"
            />
          </div>
          <div className="admin-form-item">
            <label>明天的「小事」</label>
            <Input.TextArea
              value={refForm.tomorrowSmall}
              onChange={(v) => setRefForm((f) => ({ ...f, tomorrowSmall: v }))}
              autoSize={{ minRows: 2, maxRows: 4 }}
              placeholder="一件明天就能做的小事"
            />
          </div>
          <div className="admin-form-item">
            <label>收获（选填）</label>
            <Input.TextArea
              value={refForm.harvest}
              onChange={(v) => setRefForm((f) => ({ ...f, harvest: v }))}
              autoSize={{ minRows: 2, maxRows: 4 }}
            />
          </div>
          <div className="admin-form-item">
            <label>卡住的地方（选填）</label>
            <Input.TextArea
              value={refForm.stuck}
              onChange={(v) => setRefForm((f) => ({ ...f, stuck: v }))}
              autoSize={{ minRows: 2, maxRows: 4 }}
            />
          </div>
        </div>
      </Modal>

      {/* 周/月回顾 */}
      <Modal
        visible={reviewVisible}
        title={next ? `第 ${next.round} 期${reviewType === 'weekly' ? '周' : '月'}回顾 · 到期 ${next.dueDate}` : ''}
        okText="归档"
        cancelText="取消"
        confirmLoading={reviewSaving}
        onOk={() => void submitReview()}
        onCancel={() => setReviewVisible(false)}
        unmountOnExit
      >
        <div className="admin-form">
          {answers.map((a, i) => (
            <div className="admin-form-item" key={i}>
              <label>{next?.questions[i] ?? `问题 ${i + 1}`}</label>
              <Input.TextArea
                value={a}
                onChange={(v) =>
                  setAnswers((list) => list.map((x, idx) => (idx === i ? v : x)))
                }
                autoSize={{ minRows: 2, maxRows: 5 }}
              />
            </div>
          ))}
          <div className="admin-form-tip">至少回答两问，其余可留空。</div>
        </div>
      </Modal>
    </div>
  )
}
