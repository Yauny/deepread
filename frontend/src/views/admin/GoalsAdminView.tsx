import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Button,
  Drawer,
  Empty,
  Input,
  Message,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tag,
} from '@arco-design/web-react'
import type { ColumnProps } from '@arco-design/web-react/es/Table'

import { promptModal } from '@/components/dialogs'
import { createStore, StoreError } from '@/store/store'
import type { Goal, GoalCategory, GoalReview, GoalStep } from '@/store/types'
const CATEGORY_LABEL: Record<GoalCategory, string> = {
  growth: '成长',
  health: '健康',
  career: '事业',
  finance: '财务',
  relationship: '关系',
  other: '其他',
}

const STATUS_TAG: Record<Goal['status'], { color: string; text: string }> = {
  active: { color: 'green', text: '进行中' },
  paused: { color: 'gray', text: '已暂停' },
  done: { color: 'arcoblue', text: '已完成' },
  abandoned: { color: 'red', text: '已放弃' },
}

const STEP_TAG: Record<GoalStep['status'], { color: string; text: string }> = {
  todo: { color: 'gray', text: '待办' },
  doing: { color: 'gold', text: '在做' },
  done: { color: 'green', text: '完成' },
}

function formatDate(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 10)
}

const STEP_TEXT: Record<string, string> = {
  '': '写下一个具体步骤（一行一个）',
}

/** 新建目标表单初始值 */
const EMPTY_FORM = {
  title: '',
  category: 'growth' as GoalCategory,
  reason: '',
  steps: '',
  rewardKind: 'none' as 'none' | 'spend' | 'rest',
  rewardAmount: '',
}

export default function GoalsAdminView() {
  const store = createStore()

  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(false)
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('all')

  // 新建弹窗
  const [createVisible, setCreateVisible] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [saving, setSaving] = useState(false)

  // 详情抽屉
  const [detailGoal, setDetailGoal] = useState<Goal | null>(null)
  const [detail, setDetail] = useState<{
    steps: GoalStep[]
    reviews: GoalReview[]
  }>({ steps: [], reviews: [] })
  const [detailLoading, setDetailLoading] = useState(false)
  // 三问回顾草稿
  const [reviewForm, setReviewForm] = useState({ progress: '', blocked: '', nextAction: '' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await store.listGoals()
      setGoals(res.items)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(
    () =>
      goals
        .filter((g) => cat === 'all' || g.category === cat)
        .filter((g) => status === 'all' || g.status === status)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [goals, cat, status],
  )

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: goals.length }
    for (const g of goals) c[g.status] = (c[g.status] ?? 0) + 1
    return c
  }, [goals])

  // ---- 新建 ----
  async function createGoal() {
    const title = form.title.trim()
    if (!title) {
      Message.warning('先给目标起个名字')
      return
    }
    const steps = form.steps
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    setSaving(true)
    try {
      await store.createGoal({
        title,
        category: form.category,
        reason: form.reason.trim() || undefined,
        steps,
        rewardKind: form.rewardKind === 'none' ? null : form.rewardKind,
        rewardAmount:
          form.rewardKind !== 'none' && form.rewardAmount.trim()
            ? Number(form.rewardAmount)
            : null,
      })
      Message.success('目标已建立')
      setCreateVisible(false)
      setForm({ ...EMPTY_FORM })
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  // ---- 详情抽屉 ----
  const openDetail = useCallback(
    async (goal: Goal) => {
      setDetailGoal(goal)
      setDetailLoading(true)
      try {
        const d = await store.getGoalDetail(goal.id)
        setDetail({ steps: d.steps, reviews: d.reviews })
      } catch (e) {
        if (e instanceof StoreError) Message.error(e.message)
      } finally {
        setDetailLoading(false)
      }
    },
    [store],
  )

  async function refreshDetail() {
    if (!detailGoal) return
    try {
      const d = await store.getGoalDetail(detailGoal.id)
      setDetail({ steps: d.steps, reviews: d.reviews })
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function changeStep(seq: number, next: GoalStep['status']) {
    if (!detailGoal) return
    try {
      await store.updateStepStatus(detailGoal.id, seq, next)
      await refreshDetail()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function submitThreeQuestions() {
    if (!detailGoal) return
    if (!reviewForm.progress.trim() && !reviewForm.nextAction.trim()) {
      Message.warning('至少写一句进展或下一步')
      return
    }
    try {
      await store.submitGoalReview(detailGoal.id, {
        progress: reviewForm.progress.trim(),
        blocked: reviewForm.blocked.trim(),
        nextAction: reviewForm.nextAction.trim(),
      })
      Message.success('回顾已记录')
      setReviewForm({ progress: '', blocked: '', nextAction: '' })
      await refreshDetail()
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---- 状态流转 ----
  async function pause(goal: Goal) {
    try {
      await store.pauseGoal(goal.id)
      Message.success('已暂停')
      await load()
      if (detailGoal?.id === goal.id) void openDetail(goal)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function resume(goal: Goal) {
    try {
      await store.resumeGoal(goal.id)
      Message.success('已恢复')
      await load()
      if (detailGoal?.id === goal.id) void openDetail(goal)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function finish(goal: Goal) {
    const reward = await promptModal({
      title: `标记「${goal.title}」为完成？`,
      placeholder: '给自己什么奖励？（选填，如"吃顿好的"）',
      okText: '完成',
    })
    if (reward === null) return
    try {
      await store.markGoalDone(goal.id, {
        rewardKind: 'rest',
        rewardAmount: 0,
      })
      Message.success(reward ? `已完成，奖励：${reward}` : '已完成，记得给自己一点奖励')
      await load()
      if (detailGoal?.id === goal.id) void openDetail(goal)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function abandon(goal: Goal) {
    const farewell = await promptModal({
      title: `放弃「${goal.title}」？`,
      placeholder: '告别语（选填）',
      okText: '放弃',
      danger: true,
    })
    if (farewell === null) return
    try {
      await store.abandonGoal(goal.id, farewell)
      Message.success('已放弃')
      await load()
      if (detailGoal?.id === goal.id) void openDetail(goal)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const columns: ColumnProps<Goal>[] = [
    {
      title: '目标',
      dataIndex: 'title',
      render: (_col, goal) => (
        <div>
          <div className="cell-main" style={{ cursor: 'pointer' }} onClick={() => openDetail(goal)}>
            {goal.title}
          </div>
          <div className="cell-sub">{goal.reason || '没有写下原因'}</div>
        </div>
      ),
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 90,
      render: (_col, goal) => <Tag>{CATEGORY_LABEL[goal.category]}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (_col, goal) => {
        const tag = STATUS_TAG[goal.status]
        return <Tag color={tag.color}>{tag.text}</Tag>
      },
    },
    {
      title: '进度',
      dataIndex: 'doneSteps',
      width: 90,
      sorter: (a, b) => (a.doneSteps ?? 0) - (b.doneSteps ?? 0),
      render: (_col, goal) => {
        if (goal.status === 'done') return '全部完成'
        const total = goal.totalSteps ?? 0
        return total > 0 ? `${goal.doneSteps ?? 0} / ${total}` : '—'
      },
    },
    {
      title: '回顾',
      dataIndex: 'reviewDueStatus',
      width: 120,
      render: (_col, goal) => {
        if (goal.reviewDueStatus === 'due') return <Tag color="orange">该回顾了</Tag>
        if (goal.reviewDueStatus === 'overdue')
          return <Tag color="red">逾期未回顾</Tag>
        return <Tag color="gray">未到期</Tag>
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 120,
      sorter: (a, b) => (a.createdAt < b.createdAt ? -1 : 1),
      render: (_col, goal) => formatDate(goal.createdAt),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 180,
      render: (_col, goal) => (
        <div className="cell-actions">
          <Button size="mini" onClick={() => openDetail(goal)}>
            详情
          </Button>
          {goal.status === 'active' ? (
            <>
              <Button size="mini" type="primary" onClick={() => finish(goal)}>
                完成
              </Button>
              <Button size="mini" onClick={() => pause(goal)}>
                暂停
              </Button>
              <Button size="mini" status="danger" onClick={() => abandon(goal)}>
                放弃
              </Button>
            </>
          ) : goal.status === 'paused' ? (
            <>
              <Button size="mini" type="primary" onClick={() => resume(goal)}>
                恢复
              </Button>
              <Button size="mini" status="danger" onClick={() => abandon(goal)}>
                放弃
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="admin-page">
      <div className="admin-toolbar">
        <Select
          value={cat}
          onChange={setCat}
          style={{ width: 120 }}
          options={[
            { value: 'all', label: '全部分类' },
            ...Object.entries(CATEGORY_LABEL).map(([value, label]) => ({ value, label })),
          ]}
        />
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 140 }}
          options={[
            { value: 'all', label: '全部状态' },
            ...Object.entries(STATUS_TAG).map(([value, s]) => ({
              value,
              label: counts[value] ? `${s.text} (${counts[value]})` : s.text,
            })),
          ]}
        />
        <div className="admin-toolbar-spacer" />
        <Space size={8}>
          <span className="muted">共 {rows.length} 个目标</span>
          <Button size="small" onClick={() => void load()}>
            刷新
          </Button>
        </Space>
        <Button type="primary" onClick={() => setCreateVisible(true)}>
          ＋ 新建目标
        </Button>
      </div>

      <div className="admin-panel">
        <Table
          className="admin-table"
          rowKey="id"
          data={rows}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 12, sizeCanChange: true, sizeOptions: [12, 24, 48] }}
          noDataElement={
            <div className="admin-empty">
              <Empty description="还没有目标，建一个试试" />
            </div>
          }
          scroll={{ x: 860 }}
        />
      </div>

      {/* 新建目标 */}
      <Modal
        visible={createVisible}
        title="新建目标"
        okText="建立"
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void createGoal()}
        onCancel={() => setCreateVisible(false)}
        unmountOnExit
      >
        <div className="admin-form">
          <div className="admin-form-item">
            <label>目标名称 *</label>
            <Input
              value={form.title}
              onChange={(v) => setForm((f) => ({ ...f, title: v }))}
              placeholder="一件想长期做成的事"
              maxLength={60}
            />
          </div>
          <div className="admin-form-row">
            <div className="admin-form-item">
              <label>分类</label>
              <Select
                value={form.category}
                onChange={(v) => setForm((f) => ({ ...f, category: v as GoalCategory }))}
                options={Object.entries(CATEGORY_LABEL).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>
            <div className="admin-form-item">
              <label>奖励</label>
              <Select
                value={form.rewardKind}
                onChange={(v) =>
                  setForm((f) => ({ ...f, rewardKind: v as typeof EMPTY_FORM.rewardKind }))
                }
                options={[
                  { value: 'none', label: '无' },
                  { value: 'spend', label: '花钱奖励' },
                  { value: 'rest', label: '休息奖励' },
                ]}
              />
            </div>
            {form.rewardKind !== 'none' ? (
              <div className="admin-form-item">
                <label>金额（元，选填）</label>
                <Input
                  value={form.rewardAmount}
                  onChange={(v) => setForm((f) => ({ ...f, rewardAmount: v }))}
                  placeholder="0"
                  type="number"
                />
              </div>
            ) : null}
          </div>
          <div className="admin-form-item">
            <label>为什么重要（选填）</label>
            <Input.TextArea
              value={form.reason}
              onChange={(v) => setForm((f) => ({ ...f, reason: v }))}
              placeholder="写下来，想放弃时会回来看"
              autoSize={{ minRows: 2, maxRows: 4 }}
              maxLength={300}
            />
          </div>
          <div className="admin-form-item">
            <label>具体步骤（选填）</label>
            <Input.TextArea
              value={form.steps}
              onChange={(v) => setForm((f) => ({ ...f, steps: v }))}
              placeholder={STEP_TEXT['']}
              autoSize={{ minRows: 3, maxRows: 6 }}
              maxLength={500}
            />
          </div>
        </div>
      </Modal>

      {/* 目标详情抽屉 */}
      <Drawer
        width={520}
        visible={detailGoal !== null}
        title={detailGoal ? detailGoal.title : ''}
        footer={null}
        onCancel={() => setDetailGoal(null)}
        unmountOnExit
      >
        {detailGoal ? (
          <div className="drawer-body">
            <Spin loading={detailLoading} style={{ width: '100%' }}>
            <div className="drawer-meta">
              <Tag color={STATUS_TAG[detailGoal.status].color}>
                {STATUS_TAG[detailGoal.status].text}
              </Tag>
              <Tag>{CATEGORY_LABEL[detailGoal.category]}</Tag>
              {detailGoal.reason ? <div className="cell-sub">{detailGoal.reason}</div> : null}
            </div>

            <div className="admin-section-title">步骤</div>
            <div className="admin-panel drawer-panel">
              {detail.steps.length === 0 ? (
                <div className="drawer-empty">还没有拆步骤</div>
              ) : (
                detail.steps.map((s) => (
                  <div className="sub-item" key={s.id}>
                    <div className="cell-main">
                      {s.seq}. {s.content}
                    </div>
                    <Space size={4}>
                      {(['todo', 'doing', 'done'] as const).map((st) => (
                        <Button
                          key={st}
                          size="mini"
                          type={s.status === st ? 'primary' : 'secondary'}
                          onClick={() => changeStep(s.seq, st)}
                        >
                          {STEP_TAG[st].text}
                        </Button>
                      ))}
                    </Space>
                  </div>
                ))
              )}
            </div>

            <div className="admin-section-title">三问回顾</div>
            <div className="admin-panel drawer-panel">
              {detail.reviews.length === 0 ? (
                <div className="drawer-empty">还没有回顾过，写下第一次吧</div>
              ) : (
                detail.reviews.map((r) => (
                  <div className="sub-item" key={r.id}>
                    <div className="cell-main">
                      进展：{r.progress || '—'}
                    </div>
                    {r.blocked ? <div className="cell-sub">卡点：{r.blocked}</div> : null}
                    {r.nextAction ? <div className="cell-sub">下一步：{r.nextAction}</div> : null}
                    <div className="cell-sub" style={{ marginTop: 4 }}>
                      {formatDate(r.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="admin-section-title">记一次回顾</div>
            <div className="admin-panel drawer-panel">
              <div className="admin-form">
                <div className="admin-form-item">
                  <label>进展</label>
                  <Input.TextArea
                    value={reviewForm.progress}
                    onChange={(v) => setReviewForm((f) => ({ ...f, progress: v }))}
                    autoSize={{ minRows: 1, maxRows: 3 }}
                    placeholder="最近推进了什么"
                  />
                </div>
                <div className="admin-form-item">
                  <label>卡点</label>
                  <Input.TextArea
                    value={reviewForm.blocked}
                    onChange={(v) => setReviewForm((f) => ({ ...f, blocked: v }))}
                    autoSize={{ minRows: 1, maxRows: 3 }}
                    placeholder="哪里卡住了（选填）"
                  />
                </div>
                <div className="admin-form-item">
                  <label>下一步</label>
                  <Input.TextArea
                    value={reviewForm.nextAction}
                    onChange={(v) => setReviewForm((f) => ({ ...f, nextAction: v }))}
                    autoSize={{ minRows: 1, maxRows: 3 }}
                    placeholder="下次做什么（选填）"
                  />
                </div>
                <Button type="primary" onClick={() => void submitThreeQuestions()}>
                  记下
                </Button>
              </div>
            </div>
            </Spin>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
