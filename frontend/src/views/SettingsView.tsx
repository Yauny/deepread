import { useCallback, useEffect, useState } from 'react'
import {
  Button,
  Card,
  Input,
  Message,
  Modal,
  Radio,
  Select,
  Space,
  Spin,
  Upload,
} from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Habit, Insights, Note, ReviewNextDue } from '@/store/types'
import { HABIT_PAUSE_HINT_THRESHOLD } from '@/store/types'
import { confirmModal, promptModal } from '@/components/dialogs'

/** 沉淀维度中文名（看板） */
const DIMENSION_LABEL: Record<string, string> = {
  reflections: '反思',
  notes: '笔记',
  touched: '感触',
  layerContents: '层内容',
  graduated: '问题毕业',
}

/** 反思模板模式（localStorage 持久化） */
export type ReflectMode = 'minimal' | 'full'
const REFLECT_KEY = 'zhagen.reflectMode'

/** 「我的」视图：成长看板（度量沉淀）→ 周/月回顾入口 → 习惯管理 → 设置 */
export default function SettingsView() {
  const store = createStore()

  const [insights, setInsights] = useState<Insights | null>(null)
  const [weekDue, setWeekDue] = useState<ReviewNextDue | null>(null)
  const [monthDue, setMonthDue] = useState<ReviewNextDue | null>(null)
  const [habits, setHabits] = useState<Habit[]>([])
  const [reflectMode, setReflectMode] = useState<ReflectMode>(() => {
    try {
      return (localStorage.getItem(REFLECT_KEY) as ReflectMode) ?? 'minimal'
    } catch {
      return 'minimal'
    }
  })

  // 六问回顾
  const [reviewType, setReviewType] = useState<'weekly' | 'monthly'>('weekly')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [answers, setAnswers] = useState<string[]>([])
  const [awakened, setAwakened] = useState<Note[]>([])
  const [submitting, setSubmitting] = useState(false)

  // 添加习惯
  const [habitOpen, setHabitOpen] = useState(false)
  const [habitName, setHabitName] = useState('')
  const [habitFreq, setHabitFreq] = useState<'daily' | 'weekly'>('daily')
  const [habitTarget, setHabitTarget] = useState(3)

  const load = useCallback(async () => {
    try {
      const [ins, wk, mo, hs] = await Promise.all([
        store.insights(),
        store.reviewNext('weekly'),
        store.reviewNext('monthly'),
        store.listHabits(),
      ])
      setInsights(ins)
      setWeekDue(wk)
      setMonthDue(mo)
      setHabits(hs.items)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }, [store])

  useEffect(() => {
    void load()
  }, [load])

  // ---------- 周/月回顾 ----------
  const openReview = (type: 'weekly' | 'monthly', due: ReviewNextDue) => {
    setReviewType(type)
    setAnswers(due.questions.map(() => ''))
    setAwakened([])
    setReviewOpen(true)
  }

  const submitReview = async () => {
    setSubmitting(true)
    try {
      const res = await store.submitReview(reviewType, answers)
      Message.success(
        reviewType === 'weekly' ? '周回顾已定格。这周的你，讲给了自己听。' : '月回顾已定格。沉淀会记得。',
      )
      setAwakened(res.awakened)
      setReviewOpen(false)
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // ---------- 习惯 ----------
  const addHabit = async () => {
    if (!habitName.trim()) {
      Message.warning('给习惯起个名字吧')
      return
    }
    try {
      await store.createHabit({
        name: habitName.trim(),
        frequency: habitFreq,
        weeklyTarget: habitFreq === 'weekly' ? habitTarget : undefined,
      })
      Message.success('习惯已种下。今天做了，就是赢了。')
      setHabitOpen(false)
      setHabitName('')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const pauseHabit = async (h: Habit) => {
    try {
      const reason = await promptModal({
        title: '暂停一下',
        placeholder: '暂停原因（选填：出差 / 生病 / 太累 / 没动力）',
        okText: '暂停',
      })
      if (reason === null) return
      const res = await store.pauseHabit(h.id, reason ?? '')
      if (res.hint) Message.info(res.hint)
      else Message.success('好的，暂停吧，随时回来。')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const resumeHabit = async (h: Habit) => {
    try {
      await store.resumeHabit(h.id)
      Message.success('回来了，继续。')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const archiveHabit = async (h: Habit) => {
    try {
      const ok = await confirmModal({
        title: '归档习惯',
        content: `归档「${h.name}」？记录保留，不再出现在今日习惯行。`,
        okText: '归档',
      })
      if (!ok) return
      await store.archiveHabit(h.id)
      Message.success('已归档')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---------- 设置 ----------
  const switchReflectMode = (m: ReflectMode) => {
    setReflectMode(m)
    try {
      localStorage.setItem(REFLECT_KEY, m)
    } catch {
      /* 隐私模式忽略 */
    }
    Message.success(m === 'minimal' ? '反思卡已切换为极简（心情/一件事/明天小事）' : '反思卡已切换为完整（+收获/卡住）')
  }

  const onExport = async () => {
    try {
      const payload = await store.exportData()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      a.href = url
      a.download = `zhagen-backup-${today}.json`
      a.click()
      URL.revokeObjectURL(url)
      Message.success('已导出备份文件（schemaVersion 2）')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const onImport = async (file: File) => {
    try {
      const text = await file.text()
      const payload = JSON.parse(text)
      const result = await store.importData(payload)
      Message.success(result.message)
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
      else Message.error('文件解析失败，请选择有效的备份 JSON')
    }
  }

  const onReset = async () => {
    try {
      const ok = await confirmModal({
        title: '重置所有数据',
        content: '确定要清除全部数据吗？此操作不可恢复。建议先导出备份。',
        okText: '清除',
        danger: true,
      })
      if (!ok) return
      await store.resetAll()
      Message.success('已重置全部数据')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const totalCount = insights
    ? Object.values(insights.total).reduce((a, b) => a + b, 0)
    : 0

  const reviewRow = (due: ReviewNextDue | null, label: string) => {
    const status = due?.status ?? 'pending'
    return (
      <div className="review-due-row">
        <div>
          <p style={{ fontWeight: 600 }}>
            {label}
            {status === 'due' ? <span className="goal-due-tag due">（该回顾了）</span> : null}
            {status === 'overdue' ? (
              <span className="goal-due-tag due">（还在等你，但不着急）</span>
            ) : null}
          </p>
          {due ? <p className="muted">第 {due.round} 轮 · {due.dueDate.slice(0, 10)} 到期</p> : <p className="muted">尚未开始</p>}
        </div>
        {status !== 'pending' ? (
          <Button size="small" type="primary" onClick={() => openReview(due!.type as 'weekly' | 'monthly', due!)}>
            去写
          </Button>
        ) : (
          <span className="muted" style={{ fontSize: 12 }}>未到期</span>
        )}
      </div>
    )
  }

  const activeHabits = habits.filter((h) => h.status === 'active' || h.status === 'paused')
  const archivedHabits = habits.filter((h) => h.status === 'archived')

  return (
    <Spin loading={!insights}>
      <div className="page-head">
        <h1>我的</h1>
      </div>

      {/* 成长看板：度量沉淀，不度量完成（Z24） */}
      <Card title="成长看板" style={{ marginBottom: 16 }}>
        {totalCount > 0 ? (
          <>
            <p style={{ fontSize: 22, fontWeight: 800 }}>
              你留下了 <span className="qp-num">{totalCount}</span> 条沉淀
            </p>
            <div className="mine-section-title" style={{ margin: '10px 0 6px' }}>构成</div>
            {Object.entries(insights?.total ?? {}).map(([k, v]) => (
              <div key={k} className="habit-mine-row">
                <span className="hm-name">{DIMENSION_LABEL[k] ?? k}</span>
                <span className="hm-meta">{v} 条</span>
              </div>
            ))}
            {insights && insights.week > 0 ? (
              <div className="hint-box" style={{ marginTop: 12 }}>
                这周你留下了 {insights.week} 条沉淀 —— 要进周回顾看看吗？
                <Button
                  size="small"
                  style={{ marginLeft: 8 }}
                  onClick={() => weekDue && openReview('weekly', weekDue)}
                  disabled={!weekDue || weekDue.status === 'pending'}
                >
                  一键进周回顾
                </Button>
              </div>
            ) : (
              <p className="muted" style={{ marginTop: 10 }}>
                沉淀从第一条开始：写点什么，看板会记得。
              </p>
            )}
          </>
        ) : (
          <p className="muted" style={{ textAlign: 'center', padding: '12px 0' }}>
            还没有沉淀。今天，想留下点什么吗？
          </p>
        )}
      </Card>

      {/* 周/月回顾入口 */}
      <Card title="回顾" style={{ marginBottom: 16 }}>
        {reviewRow(weekDue, '周回顾')}
        {reviewRow(monthDue, '月回顾')}
        <p className="muted" style={{ marginTop: 8 }}>
          到期由上次完成时间自动推导；提交后只读，随时可回看。不写也没有关系。
        </p>
      </Card>

      {/* 习惯管理 */}
      <Card title="习惯" style={{ marginBottom: 16 }}>
        {activeHabits.length === 0 ? (
          <p className="muted" style={{ padding: '8px 0' }}>
            还没有习惯。习惯的价值在做，不在记录。
          </p>
        ) : (
          activeHabits.map((h) => (
            <div key={h.id} className="habit-mine-row">
              <div>
                <span className="hm-name">{h.name}</span>
                {h.status === 'paused' ? <span className="hm-meta">（暂停中{h.pausedCount > 0 ? ` · 暂停过 ${h.pausedCount} 次` : ''}）</span> : null}
                <div className="hm-meta">
                  {h.frequency === 'daily'
                    ? '每天'
                    : `每周 ${h.weekDone ?? 0}/${h.weeklyTarget} 次`}
                  {h.pausedCount >= HABIT_PAUSE_HINT_THRESHOLD ? ' · 这个习惯暂停过好几次了，也许该换一个更适合你的' : ''}
                </div>
              </div>
              <Space>
                {h.status === 'active' ? (
                  <Button size="small" onClick={() => void pauseHabit(h)}>
                    暂停
                  </Button>
                ) : (
                  <Button size="small" onClick={() => void resumeHabit(h)}>
                    恢复
                  </Button>
                )}
                <Button size="small" status="danger" onClick={() => void archiveHabit(h)}>
                  归档
                </Button>
              </Space>
            </div>
          ))
        )}
        <Button size="small" type="primary" style={{ marginTop: 10 }} onClick={() => { setHabitName(''); setHabitFreq('daily'); setHabitTarget(3); setHabitOpen(true) }}>
          ＋ 添加习惯（最多 3 个）
        </Button>
        {archivedHabits.length > 0 ? (
          <p className="muted" style={{ marginTop: 8 }}>已归档 {archivedHabits.length} 个（记录保留）</p>
        ) : null}
      </Card>

      {/* 设置 */}
      <Card title="设置" style={{ marginBottom: 16 }}>
        <div className="habit-mine-row">
          <div>
            <span className="hm-name">反思卡模板</span>
            <div className="hm-meta">极简：心情/一件事/明天小事；完整：+收获/卡住</div>
          </div>
          <Radio.Group type="button" value={reflectMode} onChange={switchReflectMode}>
            <Radio value="minimal">极简</Radio>
            <Radio value="full">完整</Radio>
          </Radio.Group>
        </div>

        <div className="habit-mine-row">
          <div>
            <span className="hm-name">数据备份</span>
            <div className="hm-meta">JSON 导出/导入，兼容深读 v1 自动迁移</div>
          </div>
          <Space>
            <Button size="small" onClick={onExport}>导出</Button>
            <Upload
              showUploadList={false}
              accept="application/json"
              beforeUpload={(file) => {
                void onImport(file)
                return false
              }}
            >
              <Button size="small">导入</Button>
            </Upload>
          </Space>
        </div>

        <div className="habit-mine-row" style={{ borderBottom: 'none' }}>
          <div>
            <span className="hm-name" style={{ color: 'var(--danger)' }}>危险区</span>
            <div className="hm-meta">清除全部数据，需二次确认</div>
          </div>
          <Button size="small" status="danger" onClick={onReset}>
            重置所有数据
          </Button>
        </div>
      </Card>

      {/* 六问回顾 Modal */}
      <Modal
        title={reviewType === 'weekly' ? '周回顾 · 六问' : '月回顾 · 六问 + 沉淀回望'}
        visible={reviewOpen}
        onCancel={() => setReviewOpen(false)}
        onOk={() => void submitReview()}
        okText="提交并定格"
        cancelText="再想想"
        confirmLoading={submitting}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          {answers.map((a, i) => (
            <div key={i}>
              <div className="muted" style={{ marginBottom: 6 }}>
                {i + 1}. {weekDue?.questions[i] ?? ''}
              </div>
              <Input.TextArea
                value={a}
                onChange={(v: string) => setAnswers((prev) => prev.map((x, idx) => (idx === i ? v : x)))}
                autoSize={{ minRows: 2, maxRows: 6 }}
              />
            </div>
          ))}
          {awakened.length > 0 ? (
            <div className="hint-box">
              {awakened.map((n) => (
                <p key={n.id}>上个月，你有个没想完的问题——「{n.content}」。现在，有答案了吗？</p>
              ))}
            </div>
          ) : null}
        </Space>
      </Modal>

      {/* 添加习惯 Modal */}
      <Modal
        title="添加习惯"
        visible={habitOpen}
        onCancel={() => setHabitOpen(false)}
        onOk={() => void addHabit()}
        okText="种下"
        cancelText="再想想"
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>习惯名称</div>
            <Input value={habitName} onChange={setHabitName} placeholder="如：睡前读 10 页" maxLength={50} />
          </div>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>频率</div>
            <Radio.Group type="button" value={habitFreq} onChange={setHabitFreq}>
              <Radio value="daily">每天</Radio>
              <Radio value="weekly">每周 N 次</Radio>
            </Radio.Group>
          </div>
          {habitFreq === 'weekly' ? (
            <div>
              <div className="muted" style={{ marginBottom: 6 }}>每周几次（1-7）</div>
              <Select value={habitTarget} onChange={setHabitTarget} style={{ width: 140 }}>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <Select.Option key={n} value={n}>{n} 次</Select.Option>
                ))}
              </Select>
            </div>
          ) : null}
          <p className="muted">习惯 ≤3 个；不显示连续天数，只显示"本周 X/N 次"。</p>
        </Space>
      </Modal>
    </Spin>
  )
}
