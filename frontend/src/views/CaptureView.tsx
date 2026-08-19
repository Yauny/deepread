import { useCallback, useEffect, useState } from 'react'
import { Button, Card, Input, Message, Spin } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import type { Note } from '@/store/types'

type CapMode = 'capture' | 'question'

/** 捕捉视图：闪念 / 问题（＋Tab 中枢）；问题池回看（全部未毕业 + 毕业落库） */
export default function CaptureView() {
  const [mode, setMode] = useState<CapMode>('capture')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [week, setWeek] = useState<{ count: number; items: Note[] } | null>(null)
  const [open, setOpen] = useState<Note[] | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const store = createStore()
      const [w, o] = await Promise.all([store.weekQuestions(), store.openQuestions()])
      setWeek(w)
      setOpen(o.items)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const save = async () => {
    if (!content.trim()) {
      Message.warning(mode === 'capture' ? '写点什么再存' : '把问题写下来，它才有机会被想通')
      return
    }
    setSaving(true)
    try {
      const store = createStore()
      await store.createNote({ content: content.trim(), kind: mode })
      setSaved(mode === 'capture' ? '闪念已收入沉淀池' : '问题已进入问题池')
      setContent('')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  const graduate = async (id: string, kind: 'figured' | 'let_go') => {
    try {
      const store = createStore()
      await store.graduateNote(id, kind)
      Message.success(kind === 'figured' ? '想通了，毕业快乐' : '放下了，也是一种答案')
      void load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  return (
    <Spin loading={loading}>
      <div className="page-head">
        <h1>捕捉</h1>
      </div>

      <div className="capture-switch">
        <div className={mode === 'capture' ? 'cap-mode active' : 'cap-mode'} onClick={() => setMode('capture')}>
          💭 闪念
        </div>
        <div className={mode === 'question' ? 'cap-mode active' : 'cap-mode'} onClick={() => setMode('question')}>
          ❓ 问题
        </div>
      </div>

      <Card>
        <Input.TextArea
          placeholder={
            mode === 'capture'
              ? '随手记下此刻的想法、收获、情绪……它们会成为时间胶囊的回放素材'
              : '心里一直绕不开的问题？写下来，问题池会替你记着'
          }
          value={content}
          onChange={setContent}
          autoSize={{ minRows: 4, maxRows: 10 }}
          style={{ marginBottom: 10 }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="muted">{mode === 'capture' ? '闪念入沉淀池' : '问题入问题池'}</span>
          <Button type="primary" loading={saving} onClick={() => void save()}>
            存下
          </Button>
        </div>
        {saved && <div className="capture-saved">✓ {saved}</div>}
      </Card>

      {/* 问题池增量视角 */}
      {week && week.count > 0 && (
        <Card>
          <div className="qp-head">
            <span>
              这周，你在想 <span className="qp-num">{week.count}</span> 件事
            </span>
          </div>
          {week.items.map((n) => (
            <div key={n.id} className={n.dormant ? 'qp-item dormant' : 'qp-item'}>
              <p className="qp-text">{n.content}</p>
              <p className="qp-time">{n.createdAt.slice(5, 16).replace('T', ' ')}</p>
            </div>
          ))}
        </Card>
      )}

      {/* 问题池回看（全部未毕业） */}
      <div className="mine-section-title">问题池 · 未毕业 {open ? `(${open.length})` : ''}</div>
      {open && open.length === 0 && (
        <Card>
          <div className="muted" style={{ textAlign: 'center', padding: '12px 0' }}>
            问题池空着——要么都解决了，要么还没遇到值得记下的问题
          </div>
        </Card>
      )}
      {open &&
        open.map((n) => (
          <Card key={n.id}>
            <p style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{n.content}</p>
            <p className="qp-time" style={{ marginTop: 6 }}>
              {n.dormant ? '· 已沉睡 3 天（候车室等待唤醒）' : `· ${n.createdAt.slice(0, 10)}`}
            </p>
            <div className="qp-actions">
              <Button size="mini" className="qp-grad-btn" type="primary" onClick={() => void graduate(n.id, 'figured')}>
                想通了
              </Button>
              <Button size="mini" className="qp-grad-btn" onClick={() => void graduate(n.id, 'let_go')}>
                不重要了
              </Button>
            </div>
          </Card>
        ))}
    </Spin>
  )
}
