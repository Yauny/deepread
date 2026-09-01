import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Message, Space, Tag } from '@arco-design/web-react'

import { confirmModal } from '@/components/dialogs'
import { createStore, StoreError } from '@/store/store'
import type { ExportPayload } from '@/store/types'

export default function SettingsAdminView() {
  const store = createStore()

  const [health, setHealth] = useState<{ status: string; time?: string } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [resetting, setResetting] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const checkHealth = useCallback(async () => {
    try {
      const h = await store.health()
      setHealth(h)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
      setHealth(null)
    }
  }, [store])

  useEffect(() => {
    void checkHealth()
  }, [checkHealth])

  async function doExport() {
    setExporting(true)
    try {
      const payload: ExportPayload = await store.exportData()
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `zhagen-backup-${payload.exportedAt?.slice(0, 10) ?? 'now'}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      Message.success(
        `已导出 ${payload.books.length} 本书、${payload.notes.length} 条笔记、${payload.goals.length} 个目标等 ${payload.schemaVersion} 版数据`,
      )
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setExporting(false)
    }
  }

  async function doImport(file: File) {
    setImporting(true)
    try {
      const text = await file.text()
      const payload = JSON.parse(text)
      const res = await store.importData(payload)
      Message.success(
        res.message || `导入完成：新增 ${res.imported} 条，跳过 ${res.ignored} 条`,
      )
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
      else Message.error('文件解析失败，请选择有效的扎根备份 JSON')
    } finally {
      setImporting(false)
    }
  }

  async function doReset() {
    const ok = await confirmModal({
      title: '重置全部数据',
      content: '将清空书籍、笔记、目标、习惯、反思等所有数据，此操作不可恢复。建议先导出备份。',
      okText: '全部清空',
      danger: true,
    })
    if (!ok) return
    setResetting(true)
    try {
      await store.resetAll()
      Message.success('已重置，所有数据已清空')
      await checkHealth()
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-section-title">服务状态</div>
      <div className="admin-panel">
        <div className="admin-panel-body" style={{ padding: '16px 20px' }}>
          <div className="settings-row">
            <div>
              <div className="cell-main">后端服务</div>
              <div className="cell-sub">
                {health?.time ? `最近响应 ${formatTime(health.time)}` : '点击刷新重试'}
              </div>
            </div>
            <Space size={8}>
              {health ? (
                <Tag color={health.status === 'ok' ? 'green' : 'red'}>
                  {health.status === 'ok' ? '正常' : health.status}
                </Tag>
              ) : (
                <Tag color="gray">未知</Tag>
              )}
              <Button size="small" onClick={() => void checkHealth()}>
                刷新
              </Button>
            </Space>
          </div>
        </div>
      </div>

      <div className="admin-section-title">数据备份</div>
      <div className="admin-panel">
        <div className="admin-panel-body" style={{ padding: '16px 20px' }}>
          <div className="settings-row">
            <div>
              <div className="cell-main">导出全部数据</div>
              <div className="cell-sub">下载一份 JSON 备份，包含全部 12 张表</div>
            </div>
            <Button type="primary" loading={exporting} onClick={() => void doExport()}>
              导出
            </Button>
          </div>
          <div className="settings-row">
            <div>
              <div className="cell-main">导入备份</div>
              <div className="cell-sub">选择之前导出的 JSON 文件，合并导入</div>
            </div>
            <Button loading={importing} onClick={() => fileRef.current?.click()}>
              选择文件
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void doImport(f)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      </div>

      <div className="admin-section-title">危险操作</div>
      <div className="admin-panel">
        <div className="admin-panel-body" style={{ padding: '16px 20px' }}>
          <div className="settings-row">
            <div>
              <div className="cell-main">重置全部数据</div>
              <div className="cell-sub">清空所有数据回到初始状态，不可恢复</div>
            </div>
            <Button status="danger" loading={resetting} onClick={() => void doReset()}>
              重置
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function formatTime(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 19).replace('T', ' ')
}
