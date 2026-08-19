import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  Empty,
  Input,
  Message,
  Modal,
  Rate,
  Space,
  Spin,
} from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Dashboard, Habit } from '@/store/types'

function layerLabel(layer: number): string {
  return layer <= 4 ? `第${layer}层` : '教出层'
}

function fmtDate(d: Date): string {
  const week = ['日', '一', '二', '三', '四', '五', '六']
  return `${d.getMonth() + 1}月${d.getDate()}日 周${week[d.getDay()]}`
}

/** 今日视图：焦点卡（优先级链）+ 反思入口 + 问题池增量 + 习惯打卡 + 周月回顾 */
export default function TodayView() {
  const navigate = useNavigate()
  const [data, setData] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [reflectOpen, setReflectOpen] = useState(false)
  const [mood, setMood] = useState(3)
  const [highlight, setHighlight] = useState('')
  const [tomorrowSmall, setTomorrowSmall] = useState('')
  const [harvest, setHarvest] = useState('')
  const [stuck, setStuck] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const store = createStore()
      setData(await store.dashboard())
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const submitReflection = async () => {
    try {
      const store = createStore()
      const today = new Date().toISOString().slice(0, 10)
      await store.submitReflection({
        refDate: today,
        mood,
        highlight,
        tomorrowSmall,
        harvest,
        stuck,
      })
      Message.success('已定格今天的记录')
      setReflectOpen(false)
      setHighlight('')
      setTomorrowSmall('')
      setHarvest('')
      setStuck('')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const logHabit = async (h: Habit) => {
    try {
      const store = createStore()
      await store.logHabit(h.id)
      Message.success('已打卡')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const focus = data?.focus

  return (
    <Spin loading={loading}>
      <div className="page-head">
        <h1 className="today-hello">
          今天
          <span className="date-chip">{fmtDate(new Date())}</span>
        </h1>
      </div>

      {/* 回归引导：缺席 ≥3 天 */}
      {data && data.absentDays >= 3 && (
        <div className="return-banner">
          <span>你已经 {data.absentDays > 3650 ? '有一阵子' : `${data.absentDays} 天`} 没回来了，回来写点什么吧</span>
          <Button size="small" type="primary" onClick={() => setReflectOpen(true)}>
            写反思
          </Button>
        </div>
      )}

      {/* 反思入口卡 */}
      <div className="reflect-entry" onClick={() => setReflectOpen(true)}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>今日反思</div>
          <div className="muted">今天最值得记的一件事</div>
        </div>
        <span style={{ color: 'var(--accent)', fontSize: 20 }}>✍️</span>
      </div>

      {/* 焦点卡（优先级链：明天小事 > 书闪回 > 目标回顾 > 周月回顾 > 阅读） */}
      {focus && focus.type !== 'empty' && (
        <Card className="focus-card" hoverable onClick={() => onFocusClick(focus, navigate)}>
          <h2>{focusTitle(focus.type)}</h2>
          {focus.type === 'morrow_echo' && (
            <div>
              <p className="muted">昨晚你说，今天要做的一件小事</p>
              <p className="focus-echo">{focus.echoText}</p>
              <p className="muted" style={{ marginTop: 8 }}>
                没做也没关系，不追问——今晚重新写一句
              </p>
            </div>
          )}
          {focus.type === 'recall_due' && focus.book && (
            <div>
              <p className="focus-title">《{focus.book.title}》</p>
              <p className="muted">
                第{focus.recall?.round}次闪回已到期，趁记忆还在，写个例子吧
              </p>
            </div>
          )}
          {focus.type === 'goal_review_due' && (
            <div>
              <p className="focus-title">{focus.goalTitle}</p>
              <p className="muted">到回顾的时候了：进展、卡住、下一步最小动作</p>
            </div>
          )}
          {focus.type === 'review_due' && (
            <div>
              <p className="focus-title">{focus.reviewType === 'weekly' ? '周回顾' : '月回顾'}</p>
              <p className="muted">六问时间：看看这段时间沉淀了什么</p>
            </div>
          )}
          {focus.book && (focus.type === 'continue_reading' || focus.type === 'start_reading') && (
            <div>
              <p className="focus-title">《{focus.book.title}》</p>
              <p className="muted">
                {focus.type === 'continue_reading'
                  ? `${layerLabel(focus.book.currentLayer)} 进行中`
                  : focus.book.mode === 'light'
                    ? '浅读 · 只记触动'
                    : '一本新书，动笔即开始'}
              </p>
            </div>
          )}
          <Button
            type="primary"
            style={{ marginTop: 12 }}
            onClick={(e) => {
              e.stopPropagation()
              onFocusClick(focus, navigate)
            }}
          >
            {focusButtonText(focus.type)}
          </Button>
        </Card>
      )}

      {focus?.type === 'empty' && !loading && (
        <Card>
          <div style={{ textAlign: 'center' }}>
            <Empty description="从一本书或一个目标开始扎根" />
            <Space>
              <Button type="primary" onClick={() => navigate('/books/add')}>
                添加书籍
              </Button>
              <Button onClick={() => navigate('/goals')}>立个目标</Button>
            </Space>
          </div>
        </Card>
      )}

      {/* 问题池增量卡："这周，你在想 N 件事" */}
      {data && data.questionPool.weekCount > 0 && (
        <Card>
          <div className="qp-head">
            <span>
              这周，你在想 <span className="qp-num">{data.questionPool.weekCount}</span> 件事
            </span>
            <Button size="small" type="text" onClick={() => navigate('/capture')}>
              回看 →
            </Button>
          </div>
          {data.questionPool.items.slice(0, 3).map((n) => (
            <div key={n.id} className={n.dormant ? 'qp-item dormant' : 'qp-item'}>
              <p className="qp-text">{n.content}</p>
              <p className="qp-time">{n.createdAt.slice(5, 16).replace('T', ' ')}</p>
            </div>
          ))}
        </Card>
      )}

      {/* 今日待办习惯 */}
      {data && data.todoHabits.length > 0 && (
        <Card title="今日习惯">
          {data.todoHabits.map((h) => (
            <div key={h.id} className="habit-row">
              <div>
                <div className="habit-name">{h.name}</div>
                <div className="habit-week">
                  {h.frequency === 'weekly' ? `本周 ${h.weekDone ?? 0}/${h.weeklyTarget} 次` : '每天一次'}
                </div>
              </div>
              <Button size="small" type="primary" onClick={() => void logHabit(h)}>
                打卡
              </Button>
            </div>
          ))}
        </Card>
      )}

      {/* 周/月回顾卡 */}
      {data && data.reviews.length > 0 && (
        <Card title="回顾">
          {data.reviews.map((r) => (
            <div key={r.type} className="sub-item">
              <div>
                <p>{r.type === 'weekly' ? '周回顾' : '月回顾'}
                  {r.status === 'overdue' ? <span style={{ color: 'var(--danger)' }}>（已逾期 {r.overdueDays} 天）</span> : r.status === 'due' ? <span style={{ color: 'var(--warn)' }}>（到期）</span> : <span className="muted">（未到期）</span>}
                </p>
                <p className="muted">第 {r.round} 轮 · {r.dueDate.slice(0, 10)}</p>
              </div>
              <Button size="small" type="outline" disabled={r.status === 'pending'} onClick={() => navigate('/settings')}>
                去写
              </Button>
            </div>
          ))}
        </Card>
      )}

      {/* 闪回提醒辅卡 */}
      {data && data.dueRecalls.length > 0 && (
        <Card title="⏰ 闪回提醒">
          {data.dueRecalls.map((r) => (
            <div key={r.bookId} className="sub-item">
              <div>
                <p>《{r.bookTitle}》第{r.round}次闪回已到期</p>
                <p className="muted">趁记忆还在，写个例子吧</p>
              </div>
              <Button size="small" type="outline" onClick={() => navigate(`/books/${r.bookId}`)}>
                立即复习
              </Button>
            </div>
          ))}
        </Card>
      )}

      {data && data.openStuckCount > 0 && (
        <Card title="⚠️ 卡住待解">
          <div className="sub-item">
            <p>有{data.openStuckCount}个问题待解决</p>
            <Button size="small" onClick={() => navigate('/books')}>
              去看看
            </Button>
          </div>
        </Card>
      )}

      {/* 反思提交 Modal（提交即定格） */}
      <Modal
        title="今日反思"
        visible={reflectOpen}
        onCancel={() => setReflectOpen(false)}
        onOk={() => void submitReflection()}
        okText="提交并定格"
        cancelText="再想想"
      >
        <div style={{ marginBottom: 12 }}>
          <div className="muted" style={{ marginBottom: 6 }}>今天的心情</div>
          <Rate value={mood} onChange={setMood} count={5} />
        </div>
        <Input.TextArea
          placeholder="今天最值得记的一件事（可留空）"
          value={highlight}
          onChange={setHighlight}
          autoSize={{ minRows: 2, maxRows: 5 }}
          style={{ marginBottom: 10 }}
        />
        <Input.TextArea
          placeholder="明天的一件小事（明早回显，未完成不追问）"
          value={tomorrowSmall}
          onChange={setTomorrowSmall}
          autoSize={{ minRows: 2, maxRows: 4 }}
          style={{ marginBottom: 10 }}
        />
        <Input.TextArea
          placeholder="今天的收获（可选）"
          value={harvest}
          onChange={setHarvest}
          autoSize={{ minRows: 2, maxRows: 5 }}
          style={{ marginBottom: 10 }}
        />
        <Input.TextArea
          placeholder="卡住的地方（可选，可转闪念）"
          value={stuck}
          onChange={setStuck}
          autoSize={{ minRows: 2, maxRows: 5 }}
        />
      </Modal>
    </Spin>
  )
}

function focusTitle(type: Dashboard['focus']['type']): string {
  switch (type) {
    case 'morrow_echo':
      return '🌅 早晨回响'
    case 'recall_due':
      return '⏰ 闪回到期'
    case 'goal_review_due':
      return '🎯 目标回顾'
    case 'review_due':
      return '📋 回顾时间'
    case 'continue_reading':
      return '📖 今日聚焦'
    case 'start_reading':
      return '📖 今日聚焦'
    default:
      return ''
  }
}

function focusButtonText(type: Dashboard['focus']['type']): string {
  switch (type) {
    case 'morrow_echo':
      return '好，记下了'
    case 'recall_due':
      return '立即复习'
    case 'goal_review_due':
      return '去回顾'
    case 'review_due':
      return '去写回顾'
    case 'continue_reading':
      return '继续阅读'
    case 'start_reading':
      return '开始阅读'
    default:
      return ''
  }
}

function onFocusClick(
  focus: Dashboard['focus'],
  navigate: ReturnType<typeof useNavigate>,
): void {
  if (focus.type === 'recall_due' && focus.book) navigate(`/books/${focus.book.id}`)
  else if (focus.type === 'goal_review_due' && focus.goalId) navigate(`/goals/${focus.goalId}`)
  else if (focus.type === 'review_due') navigate('/settings')
  else if (focus.book) navigate(`/books/${focus.book.id}`)
}
