import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Button,
  Empty,
  Input,
  Message,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from '@arco-design/web-react'
import type { ColumnProps } from '@arco-design/web-react/es/Table'

import { confirmModal, promptModal } from '@/components/dialogs'
import { createStore, StoreError } from '@/store/store'
import type { Habit, HabitLog } from '@/store/types'

const STATUS_TAG: Record<Habit['status'], { color: string; text: string }> = {
  active: { color: 'green', text: '进行中' },
  paused: { color: 'gray', text: '已暂停' },
  archived: { color: 'red', text: '已归档' },
}

function formatDate(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 10)
}

function formatTime(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 16).replace('T', ' ')
}

export default function HabitsAdminView() {
  const store = createStore()

  const [habits, setHabits] = useState<Habit[]>([])
  const [logs, setLogs] = useState<HabitLog[]>([])
  const [loading, setLoading] = useState(false)
  const [logsLoading, setLogsLoading] = useState(false)
  const [status, setStatus] = useState('all')
  const [freq, setFreq] = useState('all')

  // 新建
  const [createVisible, setCreateVisible] = useState(false)
  const [name, setName] = useState('')
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily')
  const [weeklyTarget, setWeeklyTarget] = useState('3')
  const [saving, setSaving] = useState(false)

  const loadHabits = useCallback(async () => {
    setLoading(true)
    try {
      const res = await store.listHabits()
      setHabits(res.items)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [store])

  const loadLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      setLogs(await store.listHabitLogs(90))
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLogsLoading(false)
    }
  }, [store])

  useEffect(() => {
    void loadHabits()
    void loadLogs()
  }, [loadHabits, loadLogs])

  const rows = useMemo(
    () =>
      habits
        .filter((h) => status === 'all' || h.status === status)
        .filter((h) => freq === 'all' || h.frequency === freq)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [habits, status, freq],
  )

  const habitName = useMemo(() => {
    const m = new Map<string, string>()
    for (const h of habits) m.set(h.id, h.name)
    return m
  }, [habits])

  const logRows = useMemo(
    () => [...logs].sort((a, b) => (a.logDate < b.logDate ? 1 : -1)),
    [logs],
  )

  async function createHabit() {
    const n = name.trim()
    if (!n) {
      Message.warning('先给习惯起个名字')
      return
    }
    const target = Number(weeklyTarget)
    if (frequency === 'weekly' && (!Number.isInteger(target) || target < 1 || target > 7)) {
      Message.warning('周目标需为 1-7 的整数')
      return
    }
    setSaving(true)
    try {
      await store.createHabit({
        name: n,
        frequency,
        weeklyTarget: frequency === 'weekly' ? target : 0,
      })
      Message.success('习惯已建立')
      setCreateVisible(false)
      setName('')
      setFrequency('daily')
      setWeeklyTarget('3')
      await loadHabits()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function logToday(h: Habit) {
    try {
      await store.logHabit(h.id)
      Message.success(`「${h.name}」已打卡`)
      await Promise.all([loadHabits(), loadLogs()])
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function undoLog(log: HabitLog) {
    try {
      await store.undoHabitLog(log.habitId, log.logDate)
      Message.success('已撤销该次打卡')
      await Promise.all([loadHabits(), loadLogs()])
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function pause(h: Habit) {
    const reason = await promptModal({
      title: `暂停「${h.name}」？`,
      placeholder: '暂停原因（选填）',
      okText: '暂停',
    })
    if (reason === null) return
    try {
      await store.pauseHabit(h.id, reason)
      Message.success('已暂停，随时可以恢复')
      await loadHabits()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function resume(h: Habit) {
    try {
      await store.resumeHabit(h.id)
      Message.success('已恢复')
      await loadHabits()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function archive(h: Habit) {
    const ok = await confirmModal({
      title: `归档「${h.name}」？`,
      content: '归档后不再出现在打卡列表，打卡记录会保留。',
      okText: '归档',
      danger: true,
    })
    if (!ok) return
    try {
      await store.archiveHabit(h.id)
      Message.success('已归档')
      await loadHabits()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const columns: ColumnProps<Habit>[] = [
    {
      title: '习惯',
      dataIndex: 'name',
      render: (_col, h) => (
        <div>
          <div className="cell-main">{h.name}</div>
          <div className="cell-sub">
            {h.frequency === 'daily' ? '每天' : `每周 ${h.weeklyTarget} 次`} · 本周已做{' '}
            {h.weekDone ?? 0} 次
          </div>
        </div>
      ),
    },
    {
      title: '频率',
      dataIndex: 'frequency',
      width: 120,
      render: (_col, h) =>
        h.frequency === 'daily' ? (
          <Tag color="arcoblue">每天</Tag>
        ) : (
          <Tag color="gold">每周 {h.weeklyTarget} 次</Tag>
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (_col, h) => (
        <Tag color={STATUS_TAG[h.status].color}>{STATUS_TAG[h.status].text}</Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 120,
      sorter: (a, b) => (a.createdAt < b.createdAt ? -1 : 1),
      render: (_col, h) => formatDate(h.createdAt),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 200,
      render: (_col, h) => (
        <div className="cell-actions">
          {h.status === 'active' ? (
            <>
              <Button size="mini" type="primary" onClick={() => logToday(h)}>
                打卡
              </Button>
              <Button size="mini" onClick={() => pause(h)}>
                暂停
              </Button>
            </>
          ) : h.status === 'paused' ? (
            <>
              <Button size="mini" type="primary" onClick={() => resume(h)}>
                恢复
              </Button>
              <Button size="mini" status="danger" onClick={() => archive(h)}>
                归档
              </Button>
            </>
          ) : (
            <Button size="mini" onClick={() => resume(h)}>
              恢复
            </Button>
          )}
        </div>
      ),
    },
  ]

  const logColumns: ColumnProps<HabitLog>[] = [
    {
      title: '习惯',
      dataIndex: 'habitId',
      render: (_col, log) => habitName.get(log.habitId) ?? '已删除的习惯',
    },
    {
      title: '打卡日期',
      dataIndex: 'logDate',
      width: 140,
      render: (_col, log) => formatDate(log.logDate),
    },
    {
      title: '记录时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (_col, log) => formatTime(log.createdAt),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 100,
      render: (_col, log) => (
        <Button size="mini" status="danger" onClick={() => undoLog(log)}>
          撤销
        </Button>
      ),
    },
  ]

  return (
    <div className="admin-page">
      <div className="admin-toolbar">
        <Select
          value={freq}
          onChange={setFreq}
          style={{ width: 120 }}
          options={[
            { value: 'all', label: '全部频率' },
            { value: 'daily', label: '每天' },
            { value: 'weekly', label: '每周' },
          ]}
        />
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 140 }}
          options={[
            { value: 'all', label: '全部状态' },
            { value: 'active', label: '进行中' },
            { value: 'paused', label: '已暂停' },
            { value: 'archived', label: '已归档' },
          ]}
        />
        <div className="admin-toolbar-spacer" />
        <Space size={8}>
          <span className="muted">共 {rows.length} 个习惯</span>
          <Button size="small" onClick={() => void loadHabits()}>
            刷新
          </Button>
        </Space>
        <Button type="primary" onClick={() => setCreateVisible(true)}>
          ＋ 新建习惯
        </Button>
      </div>

      <div className="admin-panel">
        <Table
          className="admin-table"
          rowKey="id"
          data={rows}
          columns={columns}
          loading={loading}
          pagination={false}
          noDataElement={
            <div className="admin-empty">
              <Empty description="还没有习惯，先建一个简单的" />
            </div>
          }
          scroll={{ x: 780 }}
        />
      </div>

      <div className="admin-section-title">最近打卡记录（90 天）</div>
      <div className="admin-panel">
        <Table
          className="admin-table"
          rowKey="id"
          data={logRows.slice(0, 100)}
          columns={logColumns}
          loading={logsLoading}
          pagination={{ pageSize: 10, sizeCanChange: true, sizeOptions: [10, 20, 50] }}
          noDataElement={
            <div className="admin-empty">
              <Empty description="最近 90 天还没有打卡记录" />
            </div>
          }
          scroll={{ x: 620 }}
        />
      </div>

      <Modal
        visible={createVisible}
        title="新建习惯"
        okText="建立"
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void createHabit()}
        onCancel={() => setCreateVisible(false)}
        unmountOnExit
      >
        <div className="admin-form">
          <div className="admin-form-item">
            <label>习惯名称 *</label>
            <Input
              value={name}
              onChange={setName}
              placeholder="比如：睡前读 10 分钟书"
              maxLength={40}
            />
          </div>
          <div className="admin-form-row">
            <div className="admin-form-item">
              <label>频率</label>
              <Select
                value={frequency}
                onChange={(v) => setFrequency(v as 'daily' | 'weekly')}
                options={[
                  { value: 'daily', label: '每天' },
                  { value: 'weekly', label: '每周 N 次' },
                ]}
              />
            </div>
            {frequency === 'weekly' ? (
              <div className="admin-form-item">
                <label>周目标（1-7）</label>
                <Input
                  value={weeklyTarget}
                  onChange={setWeeklyTarget}
                  type="number"
                  maxLength={1}
                />
              </div>
            ) : null}
          </div>
          <div className="admin-form-tip">
            每周最多同时进行 3 个习惯，多了容易都断掉。
          </div>
        </div>
      </Modal>
    </div>
  )
}
