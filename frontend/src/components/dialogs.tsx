import type { ReactNode } from 'react'
import { Input, Modal } from '@arco-design/web-react'

/** 结构兼容 Arco Input 的 ref 实例（只需读输入值） */
type InputLike = { dom?: HTMLInputElement } | null

export interface ConfirmOptions {
  title: string
  content: ReactNode
  okText?: string
  cancelText?: string
  danger?: boolean
}

/** Promise 化确认框：确定 → true，取消/关闭 → false */
export function confirmModal(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    Modal.confirm({
      title: opts.title,
      content: opts.content,
      okText: opts.okText ?? '确定',
      cancelText: opts.cancelText ?? '取消',
      okButtonProps: opts.danger ? { status: 'danger' } : undefined,
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    })
  })
}

export interface PromptOptions {
  title: string
  placeholder?: string
  defaultValue?: string
  okText?: string
  cancelText?: string
  danger?: boolean
  maxLength?: number
}

/** Promise 化输入框：确定 → 输入的文本（trimmed），取消 → null */
export function promptModal(opts: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => {
    let inputRef: InputLike = null
    Modal.confirm({
      title: opts.title,
      content: (
        <Input
          ref={(node) => {
            inputRef = node
          }}
          defaultValue={opts.defaultValue}
          placeholder={opts.placeholder}
          maxLength={opts.maxLength}
          style={{ marginTop: 12 }}
        />
      ),
      okText: opts.okText ?? '确定',
      cancelText: opts.cancelText ?? '取消',
      okButtonProps: opts.danger ? { status: 'danger' } : undefined,
      onOk: () => resolve((inputRef?.dom?.value ?? '').trim()),
      onCancel: () => resolve(null),
    })
  })
}
