import { Button, Card, Message, Space, Upload } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'
import { confirmModal } from '@/components/dialogs'

export default function SettingsView() {
  const store = createStore()

  async function onExport() {
    try {
      const payload = await store.exportData()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      a.href = url
      a.download = `deepread-backup-${today}.json`
      a.click()
      URL.revokeObjectURL(url)
      Message.success('已导出备份文件')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  async function onImport(file: File) {
    try {
      const text = await file.text()
      const payload = JSON.parse(text)
      const result = await store.importData(payload)
      Message.success(result.message)
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
      else Message.error('文件解析失败，请选择有效的备份 JSON')
    }
  }

  async function onReset() {
    try {
      const ok = await confirmModal({
        title: '重置所有数据',
        content: '确定要清除全部数据吗？此操作不可恢复。',
        okText: '清除',
        danger: true,
      })
      if (!ok) return
      await store.resetAll()
      Message.success('已重置全部数据')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    }
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <div className="page-head">
        <h1>设置</h1>
      </div>

      <Card title="数据备份" style={{ marginBottom: 16 }}>
        <Space wrap>
          <Button onClick={onExport}>导出数据（JSON）</Button>
          <Upload
            showUploadList={false}
            accept="application/json"
            beforeUpload={(file) => {
              void onImport(file)
              return false // 阻止默认上传，自行处理
            }}
          >
            <Button>导入数据（JSON）</Button>
          </Upload>
        </Space>
        <p className="muted" style={{ marginTop: 10 }}>
          导出为 JSON 文件作备份；导入时自动校验结构与迁移旧格式。
        </p>
      </Card>

      <Card title="危险区">
        <Space direction="vertical" align="start">
          <Button status="danger" onClick={onReset}>
            重置所有数据
          </Button>
          <p className="muted">
            清除本地全部书籍、层记录、闪回与卡住点，需二次确认。
          </p>
        </Space>
      </Card>
    </div>
  )
}
