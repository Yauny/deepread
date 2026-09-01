import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Button,
  Empty,
  Input,
  Message,
  Modal,
  Radio,
  Select,
  Space,
  Table,
  Tag,
} from '@arco-design/web-react'
import type { ColumnProps } from '@arco-design/web-react/es/Table'

import { confirmModal } from '@/components/dialogs'
import { createStore, StoreError } from '@/store/store'
import type { Book, Goal, Note } from '@/store/types'

const KIND_TAG: Record<Note['kind'], { color: string; text: string }> = {
  capture: { color: 'arcoblue', text: '闪念' },
  question: { color: 'gold', text: '问题' },
}

function formatTime(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 16).replace('T', ' ')
}

export default function NotesAdminView() {
  const store = createStore()

  const [notes, setNotes] = useState<Note[]>([])
  const [counts, setCounts] = useState({ total: 0, open: 0, week: 0 })
  const [loading, setLoading] = useState(false)

  const [kind, setKind] = useState('all')
  const [status, setStatus] = useState('all')
  const [submitted, setSubmitted] = useState('')
  const [draft, setDraft] = useState('')

  const [books, setBooks] = useState<Book[]>([])
  const [goals, setGoals] = useState<Goal[]>([])

  // 快速捕捉
  const [captureText, setCaptureText] = useState('')
  const [captureKind, setCaptureKind] = useState<'capture' | 'question'>('capture')
  const [saving, setSaving] = useState(false)

  // 编辑弹窗
  const [editing, setEditing] = useState<Note | null>(null)
  const [editText, setEditText] = useState('')

  const loadRefs = useCallback(async () => {
    try {
      const [b, g] = await Promise.all([
        store.listBooks(),
        store.listGoals().then((r) => r.items),
      ])
      setBooks(b)
      setGoals(g)
    } catch {
      /* 关联名称只影响展示，失败不阻断 */
    }
  }, [store])

  useEffect(() => {
    void loadRefs()
  }, [loadRefs])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await store.searchNotes({
        kind: kind === 'all' ? undefined : kind,
        status: status === 'all' ? undefined : status,
        q: submitted.trim() || undefined,
        limit: 200,
      })
      setNotes(res.items)
      setCounts(res.counts)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [store, kind, status, submitted])

  useEffect(() => {
    void load()
  }, [load])

  const bookName = useMemo(() => {
    const m = new Map<string, string>()
    for (const b of books) m.set(b.id, b.title)
    return m
  }, [books])

  const goalName = useMemo(() => {
    const m = new Map<string, string>()
    for (const g of goals) m.set(g.id, g.title)
    return m
  }, [goals])

  async function quickCapture() {
    const content = captureText.trim()
    if (!content) {
      Message.warning('先写点什么')
      return
    }
    setSaving(true)
    try {
      await store.createNote({ content, kind: captureKind })
      setCaptureText('')
      Message.success(captureKind === 'question' ? '已丢进问题池' : '已捕捉')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function saveEdit() {
    if (!editing) return
    const content = editText.trim()
    if (!content) {
      Message.warning('内容不能为空')
      return
    }
    try {
      await store.updateNote(editing.id, content)
      Message.success('已保存')
      setEditing(null)
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function graduate(note: Note, kindValue: 'figured' | 'let_go') {
    try {
      await store.graduateNote(note.id, kindValue)
      Message.success(kindValue === 'figured' ? '想通了，已毕业' : '放下了，已毕业')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function remove(note: Note) {
    const ok = await confirmModal({
      title: '删除这条记录',
      content: note.content.slice(0, 60),
      okText: '删除',
      danger: true,
    })
    if (!ok) return
    try {
      await store.deleteNote(note.id)
      Message.success('已删除')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const columns: ColumnProps<Note>[] = [
    {
      title: '内容',
      dataIndex: 'content',
      render: (_col, note) => (
        <div>
          <div className="cell-main" style={{ fontWeight: 500, whiteSpace: 'pre-wrap' }}>
            {note.content}
          </div>
          <div className="cell-sub">
            {note.linkedBookId
              ? `关联《${bookName.get(note.linkedBookId) ?? '已删除的书'}》`
              : null}
            {note.linkedGoalId
              ? `${note.linkedBookId ? ' · ' : ''}关联目标「${
                  goalName.get(note.linkedGoalId) ?? '已删除的目标'
                }」`
              : null}
          </div>
        </div>
      ),
    },
    {
      title: '类型',
      dataIndex: 'kind',
      width: 100,
      render: (_col, note) => (
        <Tag color={KIND_TAG[note.kind].color}>{KIND_TAG[note.kind].text}</Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 130,
      render: (_col, note) => {
        if (note.status === 'graduated') {
          return (
            <Tag color={note.graduatedKind === 'let_go' ? 'gray' : 'green'}>
              {note.graduatedKind === 'let_go' ? '已放下' : '已想通'}
            </Tag>
          )
        }
        return note.dormant ? <Tag color="orange">沉睡</Tag> : <Tag color="arcoblue">在想</Tag>
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 150,
      sorter: (a, b) => (a.createdAt < b.createdAt ? -1 : 1),
      render: (_col, note) => formatTime(note.createdAt),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 216,
      render: (_col, note) => (
        <div className="cell-actions">
          <Button
            size="mini"
            onClick={() => {
              setEditing(note)
              setEditText(note.content)
            }}
          >
            编辑
          </Button>
          {note.status === 'open' ? (
            <>
              <Button size="mini" type="primary" onClick={() => graduate(note, 'figured')}>
                想通了
              </Button>
              <Button size="mini" onClick={() => graduate(note, 'let_go')}>
                放下
              </Button>
            </>
          ) : null}
          <Button size="mini" status="danger" onClick={() => remove(note)}>
            删除
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="admin-page">
      <div className="admin-stat-grid">
        <div className="admin-stat is-static">
          <div className="admin-stat-label">笔记总数</div>
          <div className="admin-stat-value">{counts.total}</div>
          <div className="admin-stat-hint">闪念 + 问题</div>
        </div>
        <div className="admin-stat is-static">
          <div className="admin-stat-label">还在想</div>
          <div className="admin-stat-value accent">{counts.open}</div>
          <div className="admin-stat-hint">未毕业的问题与闪念</div>
        </div>
        <div className="admin-stat is-static">
          <div className="admin-stat-label">本周新增</div>
          <div className="admin-stat-value accent">{counts.week}</div>
          <div className="admin-stat-hint">这周记下的</div>
        </div>
      </div>

      <div className="quick-capture">
        <div className="quick-capture-field">
          <Radio.Group
            value={captureKind}
            onChange={(v) => setCaptureKind(v as 'capture' | 'question')}
            type="button"
            size="small"
            style={{ marginBottom: 8 }}
          >
            <Radio value="capture">闪念</Radio>
            <Radio value="question">问题</Radio>
          </Radio.Group>
          <Input.TextArea
            value={captureText}
            onChange={setCaptureText}
            placeholder={
              captureKind === 'capture'
                ? '刚冒出来的一句话，先记下来（Ctrl+Enter 保存）'
                : '想不明白的事，丢进问题池（Ctrl+Enter 保存）'
            }
            autoSize={{ minRows: 2, maxRows: 5 }}
            maxLength={2000}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void quickCapture()
            }}
          />
        </div>
        <Button type="primary" loading={saving} onClick={() => void quickCapture()}>
          记下
        </Button>
      </div>

      <div className="admin-toolbar">
        <Select
          value={kind}
          onChange={setKind}
          style={{ width: 120 }}
          options={[
            { value: 'all', label: '全部类型' },
            { value: 'capture', label: '闪念' },
            { value: 'question', label: '问题' },
          ]}
        />
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 130 }}
          options={[
            { value: 'all', label: '全部状态' },
            { value: 'open', label: '在想' },
            { value: 'graduated', label: '已毕业' },
          ]}
        />
        <Input.Search
          allowClear
          placeholder="搜索内容"
          style={{ width: 280 }}
          value={draft}
          onChange={setDraft}
          onSearch={setSubmitted}
        />
        <div className="admin-toolbar-spacer" />
        <Space size={8}>
          <span className="muted">共 {notes.length} 条</span>
          <Button size="small" onClick={() => void load()}>
            刷新
          </Button>
        </Space>
      </div>

      <div className="admin-panel">
        <Table
          className="admin-table"
          rowKey="id"
          data={notes}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 12, sizeCanChange: true, sizeOptions: [12, 24, 48] }}
          noDataElement={
            <div className="admin-empty">
              <Empty description={submitted ? '没有匹配的记录' : '还没有记下任何东西'} />
            </div>
          }
          scroll={{ x: 900 }}
        />
      </div>

      <Modal
        visible={editing !== null}
        title="编辑笔记"
        okText="保存"
        cancelText="取消"
        onOk={() => void saveEdit()}
        onCancel={() => setEditing(null)}
        unmountOnExit
      >
        <Input.TextArea
          value={editText}
          onChange={setEditText}
          autoSize={{ minRows: 4, maxRows: 12 }}
          maxLength={2000}
        />
      </Modal>
    </div>
  )
}
