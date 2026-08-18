import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Form, Input, Message, Space, Upload } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'

export default function BookAddView() {
  const navigate = useNavigate()
  const store = createStore()

  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Arco Form 内部已阻止默认提交行为（form.js 中 onSubmit 先 e.preventDefault()），
  // 其 onSubmit 回调只接收表单 values、不接收事件对象，因此这里无需事件参数。
  async function onSubmit() {
    if (!title.trim()) {
      Message.warning('书名不能为空')
      return
    }
    setSubmitting(true)
    try {
      const book = await store.addBook({ title: title.trim(), author: author.trim() })
      if (coverFile) {
        await store.uploadCover(book.id, coverFile)
      }
      Message.success(`《${book.title}》已加入书库`)
      navigate('/books')
    } catch (e) {
      // LIMIT_REACHED 等错误文案由后端提供（PRD 9.1）
      if (e instanceof StoreError) {
        Message.error(e.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function onCoverSelected(file: File): boolean {
    // 本地预览（仅前端使用，不上传）
    const url = URL.createObjectURL(file)
    setCoverPreview(url)
    setCoverFile(file)
    return false // 阻止 Arco 默认上传
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <div className="page-head">
        <h1>添加书籍</h1>
        <Button onClick={() => navigate('/books')}>返回书库</Button>
      </div>

      <Form layout="vertical" onSubmit={onSubmit}>
        <Form.Item label="书名（必填）" required>
          <Input
            value={title}
            onChange={setTitle}
            placeholder="输入书名"
            maxLength={100}
            showWordLimit
            allowClear
          />
        </Form.Item>
        <Form.Item label="作者（选填）">
          <Input value={author} onChange={setAuthor} placeholder="输入作者" maxLength={50} allowClear />
        </Form.Item>
        <Form.Item label="封面（选填）">
          <Space align="start">
            <Upload
              showUploadList={false}
              accept="image/jpeg,image/png,image/webp,image/gif"
              beforeUpload={onCoverSelected}
            >
              <Button>{coverPreview ? '重新选择' : '选择封面图片'}</Button>
            </Upload>
            {coverPreview ? (
              <div className="cover-preview-wrap">
                <img className="cover-preview-img" src={coverPreview} alt="封面预览" />
                <Button
                  size="mini"
                  type="text"
                  status="danger"
                  onClick={() => {
                    setCoverFile(null)
                    setCoverPreview('')
                  }}
                >
                  移除
                </Button>
              </div>
            ) : null}
          </Space>
          <p className="muted" style={{ marginTop: 6 }}>
            支持 JPG / PNG / WebP / GIF，最大 5MB；不上传则使用书名首字自动封面。
          </p>
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            添加书籍
          </Button>
        </Form.Item>
      </Form>
    </div>
  )
}
