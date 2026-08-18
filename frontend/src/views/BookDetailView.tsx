import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  List,
  Message,
  Space,
  Spin,
  Tabs,
  Tag,
} from '@arco-design/web-react'
import { useNavigate, useParams } from 'react-router-dom'
import { createStore, StoreError } from '@/store/store'
import type { BookDetail, Layer, RecallNextDue, StuckPoint } from '@/store/types'
import { confirmModal, promptModal } from '@/components/dialogs'

export default function BookDetailView() {
  const { id } = useParams()
  const bookId = id ?? ''
  const navigate = useNavigate()
  const store = createStore()

  const [detail, setDetail] = useState<BookDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentTab, setCurrentTab] = useState('1')
  const [layerInputs, setLayerInputs] = useState<Record<number, string>>({})
  const [recallInput, setRecallInput] = useState('')
  const [stuckForm, setStuckForm] = useState({ location: '', question: '' })
  const [stuckBlockedText, setStuckBlockedText] = useState('')

  // 进入详情即转 deep_reading
  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const result = await store.enterBookDetail(bookId)
        if (result.warning === 'LIMIT') {
          Message.warning('请先完成一本再进行下一本')
        }
        await load()
      } catch (e) {
        if (e instanceof StoreError) {
          Message.error(e.message)
          navigate('/books')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  async function load() {
    const d = await store.getBookDetail(bookId)
    setDetail(d)
    // 同步当前 Tab 到可编辑层
    setCurrentTab(String(d.book.currentLayer))
  }

  const isMastered = detail?.book.isMastered === true
  const nextDue: RecallNextDue | null = detail?.recalls.nextDue ?? null
  const currentLayerObj = detail?.layers.find((l) => l.layer === Number(currentTab))

  // ---------- 层相关 ----------
  function layerStatusText(layer: Layer): string {
    switch (layer.status) {
      case 'not_started':
        return '未开始'
      case 'draft':
        return '进行中'
      case 'completed':
        return '已完成'
    }
  }

  const layerTitles: Record<number, { name: string; hint: string; max?: number }> = {
    1: { name: '新鲜层', hint: '写一句话预判："我觉得这本书核心在讲______"', max: 200 },
    2: { name: '结构层', hint: '写三段式骨架："作者的核心论点是 A，他用 B 和 C 来证明"', max: 800 },
    3: { name: '批判层', hint: '写"我不同意______，因为______"', max: 800 },
    4: { name: '应用层', hint: '写"我在生活中实践了______，结果是______"', max: 800 },
    5: { name: '教出层', hint: '想象一个没读过这本书的朋友，用你自己的话把这本书讲给他听（不限字数）' },
  }

  function onLayerClick(layer: Layer) {
    if (!layer.unlockable && layer.status !== 'completed') {
      Message.info(`先完成第${layer.layer - 1}层，再来看这里`)
      return
    }
    setCurrentTab(String(layer.layer))
    if (layer.status === 'not_started' || layer.status === 'draft') {
      setLayerInputs((prev) => ({ ...prev, [layer.layer]: layer.content ?? '' }))
    }
  }

  async function saveDraft() {
    const layer = Number(currentTab)
    const content = layerInputs[layer] ?? ''
    if (!content.trim()) {
      Message.warning('内容为空，先写点什么吧')
      return
    }
    try {
      await store.saveLayerDraft(bookId, layer, content)
      Message.success('进度已保存')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function completeLayer() {
    const layer = Number(currentTab)
    const content = layerInputs[layer] ?? ''
    if (!content.trim()) {
      Message.warning('内容为空，无法提交')
      return
    }
    try {
      await store.completeLayer(bookId, layer)
      Message.success(
        layer === 1
          ? '🎉 恭喜完成第1层！3天后将触发第一次闪回'
          : layer === 5
            ? '🎉 四层读透 + 讲稿完成！你已能把它讲给别人了'
            : `🎉 恭喜完成第${layer}层！`,
      )
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---------- 闪回 ----------
  async function submitRecall() {
    const example = recallInput.trim()
    if (!example) {
      Message.warning('请填写闪回内容')
      return
    }
    try {
      await store.submitRecall(bookId, example)
      Message.success('🎉 闪回已提交')
      setRecallInput('')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  function recallTaskText(round: number): string {
    if (round === 1) return '这本书讲了什么？用一句话复述它的核心'
    if (round === 2) return '结合最近生活，举一个和这本书相关的真实例子'
    return '准备讲课：你会讲哪三个要点？'
  }

  // ---------- 卡住点 ----------
  async function addStuckPoint() {
    if (!stuckForm.question.trim()) {
      Message.warning('请填写问题')
      return
    }
    try {
      await store.addStuckPoint({
        bookId,
        layer: Number(currentTab),
        location: stuckForm.location,
        question: stuckForm.question,
      })
      Message.success('问题已记录')
      setStuckForm({ location: '', question: '' })
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  /** 教出层"这句我讲不明白"：一键生成教出层卡住点 */
  async function teachBlocked() {
    try {
      await store.addStuckPoint({
        bookId,
        layer: 5,
        question: '（教出层）这句我讲不明白：' + (stuckBlockedText || '……'),
      })
      Message.success('已记录为卡住点，之后回来补')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function resolveStuckPoint(point: StuckPoint) {
    const answer = await promptModal({ title: '解决卡住点', placeholder: '答案是什么？（选填）', okText: '已解决' })
    if (answer === null) return // 取消
    try {
      await store.resolveStuckPoint(point.id, answer ?? '')
      Message.success('已解决')
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  // ---------- 放弃 / 删除 ----------
  async function abandonBook() {
    const reason = await promptModal({ title: '放弃这本书', placeholder: '放弃原因（选填）', okText: '放弃' })
    if (reason === null) return // 取消
    try {
      await store.softDeleteBook(bookId, reason ?? '')
      Message.success('已移入"已放弃"')
      navigate('/books')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function hardDelete() {
    const ok = await confirmModal({
      title: '彻底删除',
      content: '彻底删除将连同层记录、闪回、卡住点一并清除，且不可恢复。确定吗？',
      okText: '彻底删除',
      danger: true,
    })
    if (!ok) return // 取消
    try {
      await store.hardDeleteBook(bookId)
      Message.success('已彻底删除')
      navigate('/books')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  function formatDate(iso: string | null): string {
    if (!iso) return ''
    return new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  }

  return (
    <Spin loading={loading}>
      {/* 毕业证书（读透后） */}
      {detail && isMastered ? (
        <Card className="cert">
          <div className="cert-title">🎓 毕业证书</div>
          <h1 className="cert-book">《{detail.book.title}》</h1>
          {detail.book.author ? <p className="muted">{detail.book.author}</p> : null}
          <p className="muted">
            阅读跨度：{formatDate(detail.book.createdAt)} → {formatDate(detail.book.updatedAt)}
          </p>

          {detail.layers
            .filter((l) => l.layer <= 4)
            .map((l) => (
              <div key={l.layer} className="cert-section">
                <h3>{layerTitles[l.layer].name}</h3>
                <p className="cert-content">{l.content}</p>
              </div>
            ))}

          <div className="cert-section">
            <h3>我的三次闪回</h3>
            {detail.recalls.completed.map((r) => (
              <p key={r.id} className="cert-content">
                [第{r.round}次] {r.example}
              </p>
            ))}
          </div>

          <div className="cert-section">
            <h3>教出层讲稿</h3>
            <p className="cert-content">{detail.layers.find((x) => x.layer === 5)?.content}</p>
          </div>

          <div className="cert-sign">这本书，变成了我的。</div>

          <Space style={{ marginTop: 16 }}>
            <Button onClick={() => navigate('/books')}>返回书库</Button>
            <Button status="danger" onClick={hardDelete}>
              彻底删除
            </Button>
          </Space>
        </Card>
      ) : detail ? (
        <>
          <div className="page-head">
            <div>
              <h1>《{detail.book.title}》</h1>
              {detail.book.author ? <p className="muted">{detail.book.author}</p> : null}
            </div>
            <Space>
              <Button onClick={() => navigate('/books')}>返回书库</Button>
              <Button onClick={abandonBook}>放弃</Button>
              <Button status="danger" onClick={hardDelete}>
                彻底删除
              </Button>
            </Space>
          </div>

          {/* 卡住横幅 */}
          {detail.openStuckCount > 0 ? (
            <Alert
              type="warning"
              title={`有${detail.openStuckCount}个问题待解决`}
              closable={false}
              style={{ marginBottom: 14 }}
            />
          ) : null}

          {/* 闪回提醒 */}
          {nextDue && nextDue.status === 'due' ? (
            <Alert
              type="info"
              title={`《${detail.book.title}》第${nextDue.round}次闪回到期，趁记忆还在，写个例子吧`}
              closable={false}
              style={{ marginBottom: 14 }}
            />
          ) : null}

          {/* 五层 Tabs */}
          <Tabs
            activeTab={currentTab}
            onChange={(key) => {
              const layer = detail.layers[Number(key) - 1]
              if (layer) onLayerClick(layer)
            }}
          >
            {detail.layers.map((l) => (
              <Tabs.TabPane
                key={String(l.layer)}
                title={
                  l.status === 'completed' ? (
                    <span className="layer-done">
                      L{l.layer} {layerStatusText(l)}
                    </span>
                  ) : (
                    `L${l.layer} ${layerStatusText(l)}`
                  )
                }
                disabled={!l.unlockable && l.status !== 'completed'}
              />
            ))}
          </Tabs>

          {/* 当前层编辑区 */}
          {currentLayerObj ? (
            <Card title={layerTitles[currentLayerObj.layer].name} style={{ marginBottom: 16 }}>
              <p className="muted" style={{ marginBottom: 10 }}>
                {layerTitles[currentLayerObj.layer].hint}
              </p>

              {/* 只读（已完成） */}
              {currentLayerObj.status === 'completed' ? (
                <div className="layer-readonly">
                  <p>{currentLayerObj.content}</p>
                  <p className="muted" style={{ marginTop: 8 }}>
                    ✅ 已完成于 {formatDate(currentLayerObj.completedAt)}（提交即定格）
                  </p>
                </div>
              ) : (
                <>
                  <Input.TextArea
                    value={layerInputs[currentLayerObj.layer] ?? ''}
                    onChange={(v) => setLayerInputs((prev) => ({ ...prev, [currentLayerObj.layer]: v }))}
                    rows={currentLayerObj.layer === 5 ? 12 : 6}
                    maxLength={layerTitles[currentLayerObj.layer].max}
                    showWordLimit={!!layerTitles[currentLayerObj.layer].max}
                    placeholder={layerTitles[currentLayerObj.layer].hint}
                  />
                  <Space style={{ marginTop: 12 }} wrap>
                    <Button onClick={saveDraft}>保存进度</Button>
                    <Button type="primary" onClick={completeLayer}>
                      提交并完成此层
                    </Button>
                    {/* 教出层专属 */}
                    {currentLayerObj.layer === 5 ? (
                      <>
                        <Input
                          value={stuckBlockedText}
                          onChange={setStuckBlockedText}
                          placeholder="这句我讲不明白……"
                          style={{ width: 220 }}
                        />
                        <Button size="small" onClick={teachBlocked}>
                          这句我讲不明白
                        </Button>
                      </>
                    ) : null}
                  </Space>
                </>
              )}
            </Card>
          ) : null}

          {/* 闪回区 */}
          <Card
            title={
              <span>
                闪回 <span className="muted">（{detail.recalls.completed.length}/3）</span>
              </span>
            }
            style={{ marginBottom: 16 }}
          >
            {nextDue ? (
              <Alert
                type={nextDue.status === 'overdue' ? 'error' : nextDue.status === 'due' ? 'warning' : 'info'}
                content={
                  <>
                    <p>
                      {recallTaskText(nextDue.round)}
                      {nextDue.status === 'pending' ? (
                        <span>（{formatDate(nextDue.dueDate)} 到期）</span>
                      ) : nextDue.status === 'due' ? (
                        <span className="recall-due-now">已到期，快写！</span>
                      ) : (
                        <span className="recall-overdue">已逾期 {nextDue.overdueDays} 天</span>
                      )}
                    </p>
                    {nextDue.status !== 'pending' ? (
                      <Space style={{ marginTop: 8 }}>
                        <Input
                          value={recallInput}
                          onChange={setRecallInput}
                          placeholder="写下你的闪回"
                          style={{ width: 300 }}
                        />
                        <Button type="primary" onClick={submitRecall}>
                          提交闪回
                        </Button>
                      </Space>
                    ) : null}
                  </>
                }
                closable={false}
              />
            ) : (
              <Empty description="三次闪回已完成 🎉" />
            )}

            {detail.recalls.completed.length > 0 ? (
              <List
                className="recall-list"
                dataSource={[...detail.recalls.completed].reverse()}
                render={(r) => (
                  <List.Item className="recall-item">
                    <Tag color="orangered" style={{ marginBottom: 4 }}>
                      第{r.round}次
                    </Tag>
                    <p>{r.example}</p>
                    <p className="muted">{formatDate(r.createdAt)}</p>
                  </List.Item>
                )}
              />
            ) : null}
          </Card>

          {/* 卡住点区 */}
          <Card title="卡住点">
            <Space style={{ marginBottom: 12 }} wrap>
              <Input
                value={stuckForm.location}
                onChange={(v) => setStuckForm((prev) => ({ ...prev, location: v }))}
                placeholder="第X章/页（选填）"
                style={{ width: 160 }}
              />
              <Input
                value={stuckForm.question}
                onChange={(v) => setStuckForm((prev) => ({ ...prev, question: v }))}
                placeholder="我卡在……，问题是______"
              />
              <Button type="primary" onClick={addStuckPoint}>
                记录问题
              </Button>
            </Space>

            {detail.stuckPoints.length === 0 ? (
              <div className="muted">暂无卡住点，遇到读不懂的地方就记下来</div>
            ) : (
              <List
                className="stuck-list"
                dataSource={detail.stuckPoints}
                render={(p) => (
                  <List.Item
                    className={`stuck-item${p.status === 'resolved' ? ' resolved' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <Tag color="gold">L{p.layer}</Tag>
                        {p.location ? (
                          <span className="muted" style={{ marginLeft: 6 }}>
                            {p.location}
                          </span>
                        ) : null}
                        <p style={{ marginTop: 4 }}>{p.question}</p>
                        {p.status === 'resolved' ? (
                          <p className="muted" style={{ marginTop: 4 }}>
                            ✅ 答案：{p.answer || '（未填写）'}
                          </p>
                        ) : null}
                      </div>
                      {p.status === 'open' ? (
                        <Button size="small" onClick={() => resolveStuckPoint(p)}>
                          已解决
                        </Button>
                      ) : null}
                    </div>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </>
      ) : !loading ? (
        <Empty description="书籍不存在" />
      ) : null}
    </Spin>
  )
}
