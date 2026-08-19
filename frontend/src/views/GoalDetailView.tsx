import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Button,
  Card,
  Input,
  Message,
  Modal,
  Radio,
  Space,
  Spin,
} from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Goal, GoalReview, GoalStep } from '@/store/types'
import { confirmModal, promptModal } from '@/components/dialogs'
import { CATEGORY_LABEL } from '@/views/GoalsView'

/** 步骤状态流转：todo → doing → done（允许回退，Z8：目标是活的） */
const STEP_CYCLE: Record<GoalStep['status'], GoalStep['status']> = {
  todo: 'doing',
  doing: 'done',
  done: 'todo',
}

const STEP_LABEL: Record<GoalStep['status'], string> = {
  todo: '待开始',
  doing: '进行中',
  done: '已完成',
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
}

/** 目标详情：进度卡 → 步骤列表（可回退）→ 三问回顾 → 回顾时间线 → done 奖励卡 */
export default function GoalDetailView() {
  const { id } = useParams()
  const goalId = id ?? ''
  const navigate = useNavigate()
  const store = createStore()

  const [goal, setGoal] = useState<Goal | null>(null)
  const [steps, setSteps] = useState<GoalStep[]>([])
  const [reviews, setReviews] = useState<GoalReview[]>([])
  const [loading, setLoading] = useState(true)

  // 三问回顾表单
  const [reviewOpen, setReviewOpen] = useState(false)
  const [progress, setProgress] = useState('')
  const [blocked, setBlocked] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // done 奖励卡（仪式）
  const [rewardOpen, setRewardOpen] = useState(false)
  const [rewardKind, setRewardKind] = useState<'spend' | 'rest'>('spend')
  const [rewardAmount, setRewardAmount] = useState('')

  const load = async () => {
    try {
      const d = await store.getGoalDetail(goalId)
      setGoal(d.goal)
      setSteps(d.steps)
      setReviews(d.reviews)
    } catch (e) {
      if (e instanceof StoreError) {
        Message.error(e.message)
        navigate('/goals')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [goalId])

  if (!goal) {
    return (
      <Spin loading={loading}>
        <div style={{ padding: 24 }} />
      </Spin>
    )
  }

  const isDone = goal.status === 'done'

  // ---------- 步骤 ----------
  const cycleStep = async (step: GoalStep) => {
    const next = STEP_CYCLE[step.status]
    try {
      await store.updateStepStatus(goalId, step.seq, next)
      if (next === 'done') Message.success('又近了一步。')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---------- 三问回顾 ----------
  const openReview = () => {
    setProgress('')
    setBlocked('')
    setNextAction('')
    setHint(null)
    setReviewOpen(true)
  }

  const submitReview = async () => {
    setSubmitting(true)
    try {
      const res = await store.submitGoalReview(goalId, { progress, blocked, nextAction })
      Message.success('回顾已定格，下一次到期会重新推导')
      setHint(res.hint)
      setReviewOpen(false)
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // ---------- 达成 / 奖励卡 ----------
  const markDone = async () => {
    try {
      const ok = await confirmModal({
        title: '目标达成',
        content: '确认这个目标已经达成？提交后它会进入"已达成"，随时可回看。',
        okText: '达成',
      })
      if (!ok) return
      // 奖励卡：创建时未选，仪式上补选
      if (!goal.rewardKind) {
        setRewardKind('spend')
        setRewardAmount('')
        setRewardOpen(true)
        return
      }
      await store.markGoalDone(goalId)
      Message.success('目标达成。下一座山是什么？')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const submitReward = async () => {
    try {
      await store.markGoalDone(goalId, {
        rewardKind,
        rewardAmount: rewardKind === 'spend' && rewardAmount ? Number(rewardAmount) : undefined,
      })
      Message.success('目标达成。下一座山是什么？')
      setRewardOpen(false)
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---------- 放弃仪式 / 暂停 ----------
  const abandonGoal = async () => {
    const farewell = await promptModal({
      title: '放下它，不代表失败。读到这里，有什么想带走的吗？（选填）',
      placeholder: '带走的收获 / 想对自己说的话',
      okText: '放下',
    })
    if (farewell === null) return
    try {
      await store.abandonGoal(goalId, farewell ?? '')
      Message.success('已放下。带走的东西会留在沉淀里。')
      navigate('/goals')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const togglePause = async () => {
    try {
      if (goal.status === 'paused') {
        await store.resumeGoal(goalId)
        Message.success('回来了，继续。')
      } else {
        await store.pauseGoal(goalId)
        Message.success('好的，暂停吧，随时回来。')
      }
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  return (
    <Spin loading={loading}>
      {/* 达成页（目标版毕业证书） */}
      {isDone ? (
        <Card className="cert">
          <div className="cert-title">🎯 目标达成</div>
          <h1 className="cert-book">{goal.title}</h1>
          <p className="muted">
            {fmtDate(goal.createdAt)} → {fmtDate(goal.updatedAt)}
          </p>

          {goal.reason ? (
            <div className="cert-section">
              <h3>为什么开始</h3>
              <p className="cert-content">{goal.reason}</p>
            </div>
          ) : null}

          <div className="cert-section">
            <h3>步骤时间线</h3>
            {steps.map((s) => (
              <p key={s.id} className="cert-content">
                {s.status === 'done' ? '✓' : '·'} 第{s.seq}步：{s.content}
              </p>
            ))}
          </div>

          {reviews.length > 0 ? (
            <div className="cert-section">
              <h3>回顾摘要</h3>
              {[...reviews].reverse().map((r) => (
                <div key={r.id} style={{ marginBottom: 10 }}>
                  <p className="muted">{fmtDate(r.createdAt)}</p>
                  {r.progress ? <p className="cert-content">进展：{r.progress}</p> : null}
                  {r.nextAction ? <p className="cert-content">下一步：{r.nextAction}</p> : null}
                </div>
              ))}
            </div>
          ) : null}

          {goal.rewardKind ? (
            <div className="reward-card" style={{ justifyContent: 'center', marginTop: 24 }}>
              <span className="reward-emoji">{goal.rewardKind === 'spend' ? '🛍' : '☕'}</span>
              <span>
                {goal.rewardKind === 'spend'
                  ? `达成奖励：允许自己花 ${goal.rewardAmount ?? '——'} 元`
                  : '达成奖励：允许自己休息一天'}
              </span>
            </div>
          ) : null}

          <div className="cert-sign">这个目标，变成了我的。</div>

          <Button onClick={() => navigate('/goals')}>返回目标</Button>
        </Card>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h1>{goal.title}</h1>
              <p className="muted">
                {CATEGORY_LABEL[goal.category]}
                {goal.status === 'paused' ? ' · 暂停中' : ''}
                {goal.status === 'abandoned' ? ' · 已放下' : ''}
              </p>
            </div>
            <Button onClick={() => navigate('/goals')}>返回</Button>
          </div>

          {goal.reason ? (
            <div className="hint-box" style={{ marginTop: 0, marginBottom: 14 }}>
              为什么重要：{goal.reason}
            </div>
          ) : null}

          {/* 进度卡 */}
          <Card style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>
                  {steps.filter((s) => s.status === 'done').length}/{steps.length} 步
                </div>
                <p className="muted" style={{ marginTop: 4 }}>
                  最近回顾：{fmtDate(goal.lastReviewedAt)}
                  {goal.reviewDueStatus === 'due'
                    ? ' · 该回顾了'
                    : goal.reviewDueStatus === 'overdue'
                      ? ' · 还在等你回顾'
                      : ''}
                </p>
              </div>
              <Space>
                {goal.status === 'active' ? (
                  <Button onClick={togglePause}>暂停</Button>
                ) : (
                  <Button onClick={togglePause}>恢复</Button>
                )}
                <Button type="primary" onClick={markDone}>
                  达成
                </Button>
                <Button status="danger" onClick={abandonGoal}>
                  放下
                </Button>
              </Space>
            </div>
          </Card>

          {/* 三问回顾入口 */}
          <Card style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700 }}>目标回顾</div>
                <p className="muted">三问：进展如何？卡在哪？下一步最小动作是什么？</p>
              </div>
              <Button type="outline" onClick={openReview}>
                写回顾
              </Button>
            </div>
            {hint ? <div className="hint-box">{hint}</div> : null}
          </Card>

          {/* 步骤列表 */}
          <Card title={`步骤（点击序号切换状态，可回退）`} style={{ marginBottom: 16 }}>
            {steps.map((s) => (
              <div key={s.id} className={`step-row ${s.status}`} onClick={() => void cycleStep(s)}>
                <span className="step-seq" title={`点击切换到${STEP_LABEL[STEP_CYCLE[s.status]]}`}>
                  {s.status === 'done' ? '✓' : s.seq}
                </span>
                <span className="step-text">{s.content}</span>
                <span className="muted" style={{ fontSize: 12 }}>
                  {STEP_LABEL[s.status]}
                </span>
              </div>
            ))}
          </Card>

          {/* 回顾时间线 */}
          {reviews.length > 0 ? (
            <Card title={`回顾时间线（${reviews.length}）`} style={{ marginBottom: 16 }}>
              {reviews.map((r) => (
                <div key={r.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                  <p className="muted">{fmtDate(r.createdAt)}</p>
                  {r.progress ? <p style={{ fontSize: 14 }}>进展：{r.progress}</p> : null}
                  {r.blocked ? (
                    <p style={{ fontSize: 14, color: 'var(--warn)' }}>卡住：{r.blocked}</p>
                  ) : null}
                  {r.nextAction ? (
                    <p style={{ fontSize: 14, color: 'var(--ok)' }}>下一步：{r.nextAction}</p>
                  ) : null}
                </div>
              ))}
            </Card>
          ) : null}
        </>
      )}

      {/* 三问回顾 Modal */}
      <Modal
        title="目标回顾 · 三问"
        visible={reviewOpen}
        onCancel={() => setReviewOpen(false)}
        onOk={() => void submitReview()}
        okText="提交并定格"
        cancelText="再想想"
        confirmLoading={submitting}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>进展如何？</div>
            <Input.TextArea value={progress} onChange={setProgress} placeholder="这段时间做了什么（可留空）" autoSize={{ minRows: 2, maxRows: 5 }} />
          </div>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>卡在哪？</div>
            <Input.TextArea value={blocked} onChange={setBlocked} placeholder="卡住的地方（可留空）" autoSize={{ minRows: 2, maxRows: 5 }} />
          </div>
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>下一步最小动作是什么？</div>
            <Input.TextArea value={nextAction} onChange={setNextAction} placeholder="最小动作，再小一半也没关系（可留空）" autoSize={{ minRows: 2, maxRows: 5 }} />
          </div>
        </Space>
      </Modal>

      {/* 达成奖励卡 Modal */}
      <Modal
        title="这段时间的坚持，值得一份奖励。"
        visible={rewardOpen}
        onCancel={() => setRewardOpen(false)}
        onOk={() => void submitReward()}
        okText="达成"
        cancelText="先不要奖励"
      >
        <p className="muted" style={{ marginBottom: 12 }}>
          选一种奖励，留给自己。额度自定，系统不拦——但周回顾会问你这笔值不值。
        </p>
        <Radio.Group type="button" value={rewardKind} onChange={setRewardKind}>
          <Radio value="spend">🛍 消费额度</Radio>
          <Radio value="rest">☕ 休息日</Radio>
        </Radio.Group>
        {rewardKind === 'spend' ? (
          <Input
            style={{ marginTop: 10, width: 200 }}
            value={rewardAmount}
            onChange={setRewardAmount}
            placeholder="额度（元，自定）"
            type="number"
          />
        ) : (
          <p style={{ marginTop: 10, fontSize: 14 }}>达成后，允许自己休息一天。</p>
        )}
      </Modal>
    </Spin>
  )
}
