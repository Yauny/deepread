import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  Empty,
  Input,
  Message,
  Modal,
  Radio,
  Select,
  Space,
  Spin,
} from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Goal, GoalCategory } from '@/store/types'
import { MAX_ACTIVE_GOALS } from '@/store/types'

/** 分类显示映射（PRD §5.3：学习/工作/健康/关系/财务/生活） */
export const CATEGORY_LABEL: Record<GoalCategory, string> = {
  growth: '学习',
  health: '健康',
  career: '工作',
  finance: '财务',
  relationship: '关系',
  other: '生活',
}

const CATEGORIES: GoalCategory[] = ['growth', 'health', 'career', 'finance', 'relationship', 'other']

function dueText(g: Goal): string | null {
  if (g.status !== 'active') return null
  if (g.reviewDueStatus === 'due') return '该回顾了'
  if (g.reviewDueStatus === 'overdue') return '还在等你回顾'
  return null
}

/** 目标视图：进行中 ≤3 卡片 + 待回顾醒目标记 + 创建入口（行动引擎） */
export default function GoalsView() {
  const navigate = useNavigate()
  const store = createStore()

  const [goals, setGoals] = useState<Goal[]>([])
  const [activeCount, setActiveCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)

  // 创建表单
  const [title, setTitle] = useState('')
  const [reason, setReason] = useState('')
  const [category, setCategory] = useState<GoalCategory>('growth')
  const [steps, setSteps] = useState<string[]>(['', '', ''])
  const [rewardKind, setRewardKind] = useState<'spend' | 'rest' | null>(null)
  const [rewardAmount, setRewardAmount] = useState('')
  const [reviewIntervalDays, setReviewIntervalDays] = useState(7)
  const [submitting, setSubmitting] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await store.listGoals()
      setGoals(res.items)
      setActiveCount(res.activeCount)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const openCreate = () => {
    if (activeCount >= MAX_ACTIVE_GOALS) {
      Message.info('先完成一个，再开始下一个。你不可能同时长成三个人。')
      return
    }
    setTitle('')
    setReason('')
    setCategory('growth')
    setSteps(['', '', ''])
    setRewardKind(null)
    setRewardAmount('')
    setReviewIntervalDays(7)
    setCreateOpen(true)
  }

  const setStep = (i: number, v: string) => {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? v : s)))
  }

  const addStep = () => {
    if (steps.length >= 5) {
      Message.info('步骤最多 5 步，别把自己逼太紧')
      return
    }
    setSteps((prev) => [...prev, ''])
  }

  const removeStep = (i: number) => {
    if (steps.length <= 3) {
      Message.info('至少 3 步')
      return
    }
    setSteps((prev) => prev.filter((_, idx) => idx !== i))
  }

  const submit = async () => {
    const cleaned = steps.map((s) => s.trim()).filter(Boolean)
    if (!title.trim()) {
      Message.warning('你想要的不是目标，是结果。写下它：')
      return
    }
    if (cleaned.length < 3) {
      Message.warning('把目标拆成 3~5 个步骤，路才走得动')
      return
    }
    setSubmitting(true)
    try {
      await store.createGoal({
        title: title.trim(),
        category,
        reason: reason.trim(),
        steps: cleaned,
        rewardKind,
        rewardAmount: rewardKind === 'spend' && rewardAmount ? Number(rewardAmount) : null,
        reviewIntervalDays,
      })
      Message.success('目标已立下。又近了一步。')
      setCreateOpen(false)
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  const active = goals.filter((g) => g.status === 'active' || g.status === 'paused')
  const archived = goals.filter((g) => g.status === 'done' || g.status === 'abandoned')

  return (
    <Spin loading={loading}>
      <div className="page-head">
        <div>
          <h1>目标</h1>
          <p className="muted">进行中 {activeCount}/{MAX_ACTIVE_GOALS} · 只奖励沉淀，不奖励完成</p>
        </div>
        <Button type="primary" onClick={openCreate}>
          ＋ 立个目标
        </Button>
      </div>

      {active.length === 0 ? (
        <Card>
          <Empty
            description="还没有目标。你想要的不是目标，是结果——写下它："
            style={{ padding: '24px 0' }}
          />
          <div style={{ textAlign: 'center' }}>
            <Button type="primary" onClick={openCreate}>
              写下第一个目标
            </Button>
          </div>
        </Card>
      ) : (
        active.map((g) => (
          <Card key={g.id} className="card goal-card" hoverable onClick={() => navigate(`/goals/${g.id}`)}>
            <div className="goal-head">
              <h3>{g.title}</h3>
              <span className="goal-cat">
                {CATEGORY_LABEL[g.category]}
                {g.status === 'paused' ? ' · 暂停中' : ''}
              </span>
            </div>

            {g.reason ? <p className="muted" style={{ marginTop: 4 }}>为什么重要：{g.reason}</p> : null}

            {g.totalSteps ? (
              <div className="goal-steps-mini">
                {Array.from({ length: g.totalSteps }, (_, i) => i).map((i) => (
                  <span
                    key={i}
                    className={`dot${i < (g.doneSteps ?? 0) ? ' done' : ''}`}
                    title={`第${i + 1}步`}
                  />
                ))}
                <span className="muted" style={{ fontSize: 12, marginLeft: 6 }}>
                  {g.doneSteps}/{g.totalSteps} 步
                </span>
              </div>
            ) : null}

            {dueText(g) ? <div className="goal-due-tag due">《{g.title}》该回顾了：进展如何？卡在哪？下一步是什么？</div> : null}

            {g.rewardKind ? (
              <div className="reward-card">
                <span className="reward-emoji">{g.rewardKind === 'spend' ? '🛍' : '☕'}</span>
                <span>
                  {g.rewardKind === 'spend'
                    ? `达成后，允许自己花 ${g.rewardAmount ?? '——'} 元`
                    : '达成后，允许自己休息一天'}
                </span>
              </div>
            ) : null}
          </Card>
        ))
      )}

      {archived.length > 0 ? (
        <>
          <div className="mine-section-title">已达成 / 已放下（{archived.length}）</div>
          {archived.map((g) => (
            <Card key={g.id} className="card goal-card" hoverable onClick={() => navigate(`/goals/${g.id}`)}>
              <div className="goal-head">
                <h3 className={g.status === 'done' ? '' : 'muted'}>{g.title}</h3>
                <span className="goal-cat">{g.status === 'done' ? '已达成 ✓' : '已放下'}</span>
              </div>
              {g.abandonedReason ? <p className="muted">告别语：{g.abandonedReason}</p> : null}
            </Card>
          ))}
        </>
      ) : null}

      {/* 创建目标 */}
      <Modal
        title="立个目标"
        visible={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void submit()}
        okText="立下目标"
        cancelText="再想想"
        confirmLoading={submitting}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>
              你想要的不是目标，是结果。写下它：
            </div>
            <Input
              value={title}
              onChange={setTitle}
              placeholder="学会___ / 完成___ / 养成___"
              maxLength={100}
              allowClear
            />
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6 }}>为什么重要（选填，会一直放在最上面）</div>
            <Input
              value={reason}
              onChange={setReason}
              placeholder="写下它对你意味着什么"
              maxLength={255}
              allowClear
            />
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6 }}>分类</div>
            <Radio.Group type="button" value={category} onChange={setCategory}>
              {CATEGORIES.map((c) => (
                <Radio key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </Radio>
              ))}
            </Radio.Group>
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6 }}>拆解步骤（3~5 步）</div>
            {steps.map((s, i) => (
              <Space key={i} style={{ marginBottom: 8, width: '100%' }} align="center">
                <span className="step-seq">{i + 1}</span>
                <Input
                  value={s}
                  onChange={(v) => setStep(i, v)}
                  placeholder={`第${i + 1}步：`}
                  maxLength={200}
                />
                <Button size="mini" type="text" status="danger" onClick={() => removeStep(i)}>
                  删除
                </Button>
              </Space>
            ))}
            <Button size="mini" onClick={addStep}>
              ＋ 加一步
            </Button>
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6 }}>回顾间隔（惰性提醒，不强制）</div>
            <Select value={reviewIntervalDays} onChange={setReviewIntervalDays} style={{ width: 140 }}>
              <Select.Option value={7}>每 7 天</Select.Option>
              <Select.Option value={14}>每 14 天</Select.Option>
              <Select.Option value={30}>每 30 天</Select.Option>
            </Select>
          </div>

          <div>
            <div className="muted" style={{ marginBottom: 6 }}>
              目标奖励卡（选填）："这段时间的坚持，值得一份奖励。"
            </div>
            <Radio.Group type="button" value={rewardKind ?? 'none'} onChange={(v) => setRewardKind(v === 'none' ? null : (v as 'spend' | 'rest'))}>
              <Radio value="none">不要</Radio>
              <Radio value="spend">🛍 消费额度</Radio>
              <Radio value="rest">☕ 休息日</Radio>
            </Radio.Group>
            {rewardKind === 'spend' ? (
              <Input
                style={{ marginTop: 8, width: 180 }}
                value={rewardAmount}
                onChange={setRewardAmount}
                placeholder="额度（元，自定）"
                type="number"
              />
            ) : null}
          </div>
        </Space>
      </Modal>
    </Spin>
  )
}
