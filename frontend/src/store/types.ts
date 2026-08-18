/* ============================================================
 * src/store/types.ts —— 前端实体类型（与后端 API 契约一致）
 * 契约：docs/api-design.md §2
 * ============================================================ */

export type BookStatus = 'pending' | 'deep_reading' | 'mastered' | 'abandoned'
export type LayerStatus = 'not_started' | 'draft' | 'completed'

/** 书籍 */
export interface Book {
  id: string
  title: string
  author: string
  cover?: string // 封面路径（/api/covers/xxx.jpg，空/缺失=无封面）
  status: BookStatus
  currentLayer: number
  createdAt: string
  updatedAt: string
  abandonedReason: string
  overdueDays?: number // 列表派生（服务端计算）
}

/** 层记录 */
export interface Layer {
  id: string
  bookId: string
  layer: number
  content: string
  status: LayerStatus
  completedAt: string | null
  updatedAt: string
  unlockable?: boolean // 详情页派生
  readonly?: boolean
}

/** 闪回记录（已提交） */
export interface Recall {
  id: string
  bookId: string
  round: number
  example: string
  createdAt: string
  dueDate: string
  status: 'completed'
  overdue: boolean
}

/** 闪回下次到期派生 */
export interface RecallNextDue {
  round: number
  dueDate: string
  status: 'pending' | 'due' | 'overdue'
  overdueDays: number
}

/** 卡住点 */
export interface StuckPoint {
  id: string
  bookId: string
  layer: number
  location: string
  question: string
  answer: string
  status: 'open' | 'resolved'
  createdAt: string
  resolvedAt: string | null
}

/** 书籍详情聚合（GET /api/books/:id） */
export interface BookDetail {
  book: Book & { overdueDays: number; isMastered: boolean }
  layers: Layer[]
  recalls: {
    completed: Recall[]
    nextDue: RecallNextDue | null
  }
  stuckPoints: StuckPoint[]
  openStuckCount: number
}

/** 首页看板聚合（GET /api/dashboard） */
export interface Dashboard {
  focus: {
    type: 'recall_due' | 'continue_reading' | 'start_reading' | 'empty'
    book: Book | null
    action: 'review' | 'continue' | 'start' | null
    recall: { round: number; dueDate: string } | null
  }
  dueRecalls: Array<{
    bookId: string
    bookTitle: string
    round: number
    dueDate: string
    overdueDays: number
  }>
  openStuckCount: number
}

/** 导出载荷（GET /api/export） */
export interface ExportPayload {
  schemaVersion: number
  exportedAt: string
  books: Book[]
  layers: Layer[]
  recalls: Recall[]
  stuckPoints: StuckPoint[]
}

/** 常量（与后端一致） */
export const MAX_DEEP_READING = 3
export const LAYER_COUNT = 5
export const RECALL_INTERVALS_DAYS = [3, 7, 15] as const
export const RECALL_OVERDUE_GRACE_DAYS = 7
