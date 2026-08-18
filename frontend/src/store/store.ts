/* ============================================================
 * src/store/store.ts —— 前端数据访问层（API 客户端封装）
 * 架构变更（2026-08）：localStorage → 后端 API（docs/api-design.md）
 * 业务规则全部在后端 service 层；本模块仅做请求转发与错误上抛。
 * ============================================================ */

import { api, ApiError } from '@/api/client'
import type {
  Book,
  BookDetail,
  Dashboard,
  ExportPayload,
  Layer,
  Recall,
  RecallNextDue,
  StuckPoint,
} from './types'

export * from './types'

/** 业务错误（携带 code，供视图映射 PRD 文案） */
export class StoreError extends Error {
  code: string
  status: number
  constructor(err: ApiError) {
    super(err.message)
    this.name = 'StoreError'
    this.code = err.code
    this.status = err.status
  }
}

/** 包装 API 调用：统一抛 StoreError */
async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ApiError) throw new StoreError(e)
    throw e
  }
}

export interface Store {
  // 书籍
  addBook(input: { title: string; author?: string }): Promise<Book>
  softDeleteBook(id: string, reason?: string): Promise<Book>
  restoreBook(id: string): Promise<Book>
  hardDeleteBook(id: string): Promise<void>
  enterBookDetail(id: string): Promise<{ book: Book; warning: 'LIMIT' | null }>
  listBooks(status?: string): Promise<Book[]>
  getBookDetail(id: string): Promise<BookDetail>
  uploadCover(id: string, file: File): Promise<Book>

  // 层
  saveLayerDraft(bookId: string, layer: number, content: string): Promise<Layer>
  completeLayer(bookId: string, layer: number): Promise<Layer>

  // 闪回
  submitRecall(bookId: string, example: string): Promise<Recall>
  listRecalls(bookId: string): Promise<{ completed: Recall[]; nextDue: RecallNextDue | null }>

  // 卡住点
  addStuckPoint(input: { bookId: string; layer: number; location?: string; question: string }): Promise<StuckPoint>
  resolveStuckPoint(id: string, answer?: string): Promise<StuckPoint>

  // 看板 / 导入导出 / 设置
  dashboard(): Promise<Dashboard>
  exportData(): Promise<ExportPayload>
  importData(payload: unknown): Promise<{ imported: number; ignored: number; message: string }>
  resetAll(): Promise<void>
}

export function createStore(): Store {
  return {
    // ---- 书籍 ----
    addBook: (input) => wrap(() => api.addBook(input)),
    softDeleteBook: (id, reason) => wrap(() => api.abandonBook(id, reason)),
    restoreBook: (id) => wrap(() => api.restoreBook(id)),
    hardDeleteBook: (id) => wrap(() => api.hardDeleteBook(id)),
    enterBookDetail: (id) => wrap(() => api.enterBook(id)),
    listBooks: (status) => wrap(async () => (await api.listBooks(status)).items),
    getBookDetail: (id) => wrap(() => api.getBookDetail(id)),
    uploadCover: (id, file) => wrap(() => api.uploadCover(id, file)),

    // ---- 层 ----
    saveLayerDraft: (bookId, layer, content) =>
      wrap(async () => (await api.saveLayer(bookId, layer, content)).layer),
    completeLayer: (bookId, layer) =>
      wrap(async () => (await api.completeLayer(bookId, layer)).layer),

    // ---- 闪回 ----
    submitRecall: (bookId, example) => wrap(() => api.submitRecall(bookId, example)),
    listRecalls: (bookId) => wrap(() => api.listRecalls(bookId)),

    // ---- 卡住点 ----
    addStuckPoint: (input) => wrap(() => api.addStuckPoint(input.bookId, input)),
    resolveStuckPoint: (id, answer) => wrap(() => api.resolveStuckPoint(id, answer)),

    // ---- 看板 / 导入导出 ----
    dashboard: () => wrap(() => api.dashboard()),
    exportData: () => wrap(() => api.exportData()),
    importData: (payload) => wrap(() => api.importData(payload)),
    resetAll: () => wrap(() => api.resetAll()),
  }
}
