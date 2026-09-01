import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Empty, Message, Spin, Tag } from '@arco-design/web-react'

import { createStore, StoreError } from '@/store/store'
import type { Book, Dashboard, Goal, Habit, Insights } from '@/store/types'

const FOCUS_LABEL: Record<string, string> = {
  morrow_echo: '昨晚的明天小事',
  recall_due: '闪回到期',
  goal_review_due: '目标该回顾了',
  review_due: '周月回顾到期',
  continue_reading: '继续深读',
  start_reading: '可以开始一本新书',
  empty: '今天还没有安排',
}

interface Overview {
  dashboard: Dashboard | null
  insights: Insights | null
  books: Book[]
  goals: Goal[]
  habits: Habit[]
}

export default function OverviewView() {
  const navigate = useNavigate()
  const store = createStore()

  const [data, setData] = useState<Overview>({
    dashboard: null,
    insights: null,
    books: [],
    goals: [],
    habits: [],
  })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [dashboard, insights, books, goals, habits] = await Promise.all([
        store.dashboard(),
        store.insights(),
        store.listBooks(),
        store.listGoals().then((r) => r.items),
        store.listHabits().then((r) => r.items),
      ])
      setData({ dashboard, insights, books, goals, habits })
    } catch (e) {
      // 概览是聚合页：任一接口失败只提示，不阻断其它区块
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void load()
  }, [load])

  const { dashboard, insights, books, goals, habits } = data

  const reading = books.filter((b) => b.status === 'deep_reading')
  const mastered = books.filter((b) => b.status === 'mastered')
  const pending = books.filter((b) => b.status === 'pending')
  const activeGoals = goals.filter((g) => g.status === 'active')
  const activeHabits = habits.filter((h) => h.status === 'active')
  const stuckBooks = reading.filter((b) => (b.overdueDays ?? 0) > 0)

  const stats = [
    {
      label: '深读中',
      value: reading.length,
      hint: `待开始 ${pending.length} 本 · 已读透 ${mastered.length} 本`,
      tone: 'accent',
      to: '/books',
    },
    {
      label: '待办闪回',
      value: dashboard?.dueRecalls.length ?? 0,
      hint: dashboard?.dueRecalls.length ? '有书在等你回顾' : '暂时都还上了',
      tone: (dashboard?.dueRecalls.length ?? 0) > 0 ? 'warn' : '',
      to: '/books',
    },
    {
      label: '进行中目标',
      value: activeGoals.length,
      hint: `共 ${goals.length} 个目标`,
      tone: '',
      to: '/goals',
    },
    {
      label: '本周沉淀',
      value: insights?.week ?? 0,
      hint: `累计 ${(insights?.total.notes ?? 0) + (insights?.total.layerContents ?? 0)} 条记录`,
      tone: 'accent',
      to: '/notes',
    },
    {
      label: '进行中习惯',
      value: activeHabits.length,
      hint: dashboard?.todoHabits.length
        ? `今天还有 ${dashboard.todoHabits.length} 个没打卡`
        : '今天都打过了',
      tone: dashboard?.todoHabits.length ? 'warn' : '',
      to: '/habits',
    },
    {
      label: '待解决卡住点',
      value: dashboard?.openStuckCount ?? 0,
      hint: '讲不下去的地方',
      tone: (dashboard?.openStuckCount ?? 0) > 0 ? 'warn' : '',
      to: '/books',
    },
  ]

  const focus = dashboard?.focus

  return (
    <div className="admin-page">
      <div className="admin-stat-grid">
        {stats.map((s) => (
          <div
            key={s.label}
            className="admin-stat"
            onClick={() => navigate(s.to)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') navigate(s.to)
            }}
          >
            <div className="admin-stat-label">{s.label}</div>
            <div className={`admin-stat-value${s.tone ? ` ${s.tone}` : ''}`}>{s.value}</div>
            <div className="admin-stat-hint">{s.hint}</div>
          </div>
        ))}
      </div>

      <Spin loading={loading} style={{ width: '100%' }}>
        <div className="admin-section-title">今日聚焦</div>
        <div className="admin-panel">
          {!focus || focus.type === 'empty' ? (
            <div className="admin-panel-body">
              <Empty description="今天没有到期的事，随便翻翻书库吧" />
            </div>
          ) : (
            <div className="admin-panel-body" style={{ padding: '18px 20px' }}>
              <div className="cell-sub" style={{ marginBottom: 6 }}>
                {FOCUS_LABEL[focus.type] ?? '今日聚焦'}
              </div>
              {focus.echoText ? (
                <div className="focus-echo">{focus.echoText}</div>
              ) : null}
              {focus.book ? (
                <>
                  <div
                    className="cell-main"
                    style={{ fontSize: 18, cursor: 'pointer' }}
                    onClick={() => navigate(`/books/${focus.book?.id}`)}
                  >
                    《{focus.book.title}》
                  </div>
                  <div className="cell-sub">
                    {focus.recall
                      ? `第 ${focus.recall.round} 次闪回 · 到期 ${focus.recall.dueDate.slice(0, 10)}`
                      : focus.book.author || '继续往下读一层'}
                  </div>
                </>
              ) : (
                <div className="cell-main">{focus.goalTitle ?? '看看今天想推进什么'}</div>
              )}
            </div>
          )}
        </div>

        <div className="admin-section-title">待办</div>
        <div className="admin-panel">
          <div className="admin-panel-head">
            <h2>闪回到期</h2>
            <span className="muted">共 {dashboard?.dueRecalls.length ?? 0} 条</span>
          </div>
          <div className="admin-panel-body" style={{ padding: '6px 20px 14px' }}>
            {!dashboard?.dueRecalls.length ? (
              <Empty description="没有到期的闪回" />
            ) : (
              dashboard.dueRecalls.map((r) => (
                <div className="sub-item" key={`${r.bookId}-${r.round}`}>
                  <div>
                    <div className="cell-main">《{r.bookTitle}》</div>
                    <div className="cell-sub">
                      第 {r.round} 次闪回 · 到期 {r.dueDate.slice(0, 10)}
                    </div>
                  </div>
                  <Tag color={r.overdueDays > 0 ? 'red' : 'green'}>
                    {r.overdueDays > 0 ? `逾期 ${r.overdueDays} 天` : '到期'}
                  </Tag>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="admin-section-title">今日习惯</div>
        <div className="admin-panel">
          <div className="admin-panel-head">
            <h2>打卡</h2>
            <span className="muted">
              {dashboard?.todoHabits.length
                ? `待打卡 ${dashboard.todoHabits.length} 个`
                : '今天已完成'}
            </span>
          </div>
          <div className="admin-panel-body" style={{ padding: '6px 20px 14px' }}>
            {!activeHabits.length ? (
              <Empty description="还没有进行中的习惯" />
            ) : (
              activeHabits.map((h) => {
                const todo = dashboard?.todoHabits.some((t) => t.id === h.id)
                return (
                  <div className="habit-row" key={h.id}>
                    <div>
                      <div className="cell-main">{h.name}</div>
                      <div className="cell-sub">
                        {h.frequency === 'daily' ? '每天' : `每周 ${h.weeklyTarget} 次`} · 本周{' '}
                        {h.weekDone ?? 0} 次
                      </div>
                    </div>
                    <Tag color={todo ? 'orange' : 'green'}>{todo ? '待打卡' : '已打卡'}</Tag>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {stuckBooks.length ? (
          <>
            <div className="admin-section-title">需要留意</div>
            <div className="banner warn">
              {stuckBooks.length} 本书已逾期未推进（
              {stuckBooks.map((b) => `《${b.title}》${b.overdueDays} 天`).join('、')}）——
              逾期超过 7 天就不再催了，随时可以回来。
            </div>
          </>
        ) : null}
      </Spin>
    </div>
  )
}
