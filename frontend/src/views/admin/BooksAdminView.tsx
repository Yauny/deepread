import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Empty,
  Input,
  Message,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
} from '@arco-design/web-react'
import type { ColumnProps } from '@arco-design/web-react/es/Table'

import BookCover from '@/components/BookCover'
import { confirmModal, promptModal } from '@/components/dialogs'
import { createStore, StoreError } from '@/store/store'
import type { Book, BookStatus } from '@/store/types'

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: '全部状态' },
  { value: 'deep_reading', label: '深读中' },
  { value: 'pending', label: '待开始' },
  { value: 'mastered', label: '已读透' },
  { value: 'abandoned', label: '已放弃' },
]

const STATUS_TAG: Record<BookStatus, { color: string; text: string }> = {
  deep_reading: { color: 'arcoblue', text: '深读中' },
  pending: { color: 'gray', text: '待开始' },
  mastered: { color: 'green', text: '已读透' },
  abandoned: { color: 'red', text: '已放弃' },
}

function formatDate(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 10)
}

export default function BooksAdminView() {
  const navigate = useNavigate()
  const store = createStore()

  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('deep_reading')
  const [keyword, setKeyword] = useState('')
  const [selected, setSelected] = useState<string[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      // 一次拉全量：状态切换与搜索都在本地完成，避免每次筛选都打接口
      setBooks(await store.listBooks())
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void load()
  }, [load])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: books.length }
    for (const b of books) c[b.status] = (c[b.status] ?? 0) + 1
    return c
  }, [books])

  const rows = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return books
      .filter((b) => status === 'all' || b.status === status)
      .filter(
        (b) =>
          !kw ||
          b.title.toLowerCase().includes(kw) ||
          (b.author ?? '').toLowerCase().includes(kw),
      )
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  }, [books, status, keyword])

  async function abandon(book: Book, reason: string | null) {
    await store.softDeleteBook(book.id, reason ?? '')
  }

  async function batchAbandon() {
    const reason = await promptModal({
      title: `放弃选中的 ${selected.length} 本书（原因选填，进度会保留）`,
      placeholder: '放弃原因（选填）',
      okText: '放弃',
    })
    if (reason === null) return
    try {
      for (const id of selected) {
        const book = books.find((b) => b.id === id)
        if (book && book.status !== 'abandoned') await abandon(book, reason)
      }
      Message.success(`已移入"已放弃"${selected.length} 本`)
      setSelected([])
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function hardDelete(id: string, title: string) {
    try {
      const ok = await confirmModal({
        title: '彻底删除',
        content: `彻底删除《${title}》？连同层记录、闪回、卡住点一并清除，不可恢复。`,
        okText: '彻底删除',
        danger: true,
      })
      if (!ok) return
      await store.hardDeleteBook(id)
      Message.success('已彻底删除')
      setSelected((s) => s.filter((x) => x !== id))
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function restore(book: Book) {
    try {
      await store.restoreBook(book.id)
      Message.success(`《${book.title}》已恢复，进度原样保留`)
      await load()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  const columns: ColumnProps<Book>[] = [
    {
      title: '书名',
      dataIndex: 'title',
      render: (_col, book) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BookCover title={book.title} cover={book.cover} size="sm" />
          <div style={{ minWidth: 0 }}>
            <div
              className="cell-main"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/books/${book.id}`)}
            >
              《{book.title}》
            </div>
            <div className="cell-sub">{book.author || '未填作者'}</div>
          </div>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 150,
      render: (_col, book) => {
        const tag = STATUS_TAG[book.status]
        return (
          <Space size={4} wrap>
            <Tag color={tag.color}>{tag.text}</Tag>
            {(book.overdueDays ?? 0) > 0 ? (
              <Tooltip content={`已逾期 ${book.overdueDays} 天未推进`}>
                <Tag color="orange">逾期 {book.overdueDays} 天</Tag>
              </Tooltip>
            ) : null}
          </Space>
        )
      },
    },
    {
      title: '模式',
      dataIndex: 'mode',
      width: 96,
      render: (_col, book) => (
        <Tag color={book.mode === 'light' ? 'gold' : 'green'}>
          {book.mode === 'light' ? '浅读' : '深耕'}
        </Tag>
      ),
    },
    {
      title: '进度',
      dataIndex: 'currentLayer',
      width: 110,
      sorter: (a, b) => a.currentLayer - b.currentLayer,
      render: (_col, book) =>
        book.status === 'mastered' ? '五层 + 教出层' : `第 ${book.currentLayer} 层`,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 124,
      sorter: (a, b) => (a.updatedAt < b.updatedAt ? -1 : 1),
      render: (_col, book) => formatDate(book.updatedAt),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 216,
      render: (_col, book) => (
        <div className="cell-actions">
          <Button size="mini" onClick={() => navigate(`/books/${book.id}`)}>
            详情
          </Button>
          {book.status === 'abandoned' ? (
            <>
              <Button size="mini" type="primary" onClick={() => restore(book)}>
                恢复
              </Button>
              <Button
                size="mini"
                status="danger"
                onClick={() => hardDelete(book.id, book.title)}
              >
                删除
              </Button>
            </>
          ) : (
            <Button
              size="mini"
              onClick={async () => {
                const reason = await promptModal({
                  title: `放弃《${book.title}》（已读到第 ${book.currentLayer} 层，原因选填）`,
                  placeholder: '放弃原因（选填）',
                  okText: '放弃',
                })
                if (reason === null) return
                try {
                  await abandon(book, reason)
                  Message.success('已移入"已放弃"')
                  await load()
                } catch (e) {
                  if (e instanceof StoreError) Message.error(e.message)
                }
              }}
            >
              放弃
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="admin-page">
      <div className="admin-toolbar">
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 148 }}
          options={STATUS_OPTIONS.map((o) => ({
            value: o.value,
            label: counts[o.value] ? `${o.label} (${counts[o.value]})` : o.label,
          }))}
        />
        <Input.Search
          allowClear
          placeholder="搜索书名或作者"
          style={{ width: 260 }}
          value={keyword}
          onChange={setKeyword}
        />
        <div className="admin-toolbar-spacer" />
        {selected.length > 0 ? (
          <Space size={8}>
            <span className="muted">已选 {selected.length} 本</span>
            <Button size="small" onClick={batchAbandon}>
              批量放弃
            </Button>
            <Button size="small" onClick={() => setSelected([])}>
              取消选择
            </Button>
          </Space>
        ) : null}
        <Button type="primary" onClick={() => navigate('/books/add')}>
          ＋ 添加书籍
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
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: selected,
            onChange: (keys) => setSelected(keys as string[]),
          }}
          noDataElement={
            <div className="admin-empty">
              <Empty description={keyword ? '没有匹配的书' : '这个状态下还没有书'} />
            </div>
          }
          scroll={{ x: 980 }}
        />
      </div>
    </div>
  )
}
