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
  Goal,
  GoalCategory,
  GoalReview,
  GoalStep,
  Habit,
  HabitLog,
  Insights,
  Layer,
  Note,
  OnboardingStatus,
  Recall,
  RecallNextDue,
  Reflection,
  Review,
  ReviewNextDue,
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
  addBook(input: { title: string; author?: string; mode?: 'light' | 'deep' }): Promise<Book>
  softDeleteBook(id: string, reason?: string): Promise<Book>
  restoreBook(id: string): Promise<Book>
  hardDeleteBook(id: string): Promise<void>
  enterBookDetail(id: string): Promise<{ book: Book; warning: 'LIMIT' | null }>
  listBooks(status?: string): Promise<Book[]>
  getBookDetail(id: string): Promise<BookDetail>
  uploadCover(id: string, file: File): Promise<Book>

  // 层
  saveLayerDraft(bookId: string, layer: number, content: string, touched?: string): Promise<Layer>
  completeLayer(bookId: string, layer: number): Promise<Layer>

  // 闪回
  submitRecall(bookId: string, example: string): Promise<Recall>
  listRecalls(bookId: string): Promise<{ completed: Recall[]; nextDue: RecallNextDue | null }>

  // 卡住点
  addStuckPoint(input: { bookId: string; layer: number; location?: string; question: string }): Promise<StuckPoint>
  resolveStuckPoint(id: string, answer?: string): Promise<StuckPoint>

  // 看板 / 导入导出 / 设置
  dashboard(): Promise<Dashboard>
  insights(): Promise<Insights>
  onboardingStatus(): Promise<OnboardingStatus>
  health(): Promise<{ status: string; time?: string }>
  exportData(): Promise<ExportPayload>
  importData(payload: unknown): Promise<{ imported: number; ignored: number; message: string }>
  resetAll(): Promise<void>

  // ---- 扎根（Zhagen）----

  // 目标
  listGoals(): Promise<{ items: Goal[]; activeCount: number }>
  createGoal(input: {
    title: string
    category: GoalCategory
    reason?: string
    steps: string[]
    rewardKind?: 'spend' | 'rest' | null
    rewardAmount?: number | null
    reviewIntervalDays?: number
  }): Promise<Goal>
  getGoalDetail(id: string): Promise<{ goal: Goal; steps: GoalStep[]; reviews: GoalReview[] }>
  updateStepStatus(goalId: string, seq: number, status: 'todo' | 'doing' | 'done'): Promise<GoalStep>
  submitGoalReview(goalId: string, input: { progress: string; blocked: string; nextAction: string }): Promise<{ review: GoalReview; hint: string | null }>
  markGoalDone(goalId: string, input?: { rewardKind?: 'spend' | 'rest'; rewardAmount?: number }): Promise<Goal>
  abandonGoal(goalId: string, farewell?: string): Promise<Goal>
  pauseGoal(goalId: string): Promise<Goal>
  resumeGoal(goalId: string): Promise<Goal>

  // 反思
  getReflection(date: string): Promise<Reflection>
  submitReflection(input: Partial<Reflection>): Promise<Reflection>
  listReflections(limit?: number): Promise<Reflection[]>

  // 笔记（捕捉 / 问题池）
  createNote(input: {
    content: string
    kind: 'capture' | 'question'
    linkedBookId?: string | null
    linkedGoalId?: string | null
  }): Promise<Note>
  updateNote(id: string, content: string): Promise<Note>
  graduateNote(id: string, kind: 'figured' | 'let_go'): Promise<Note>
  weekQuestions(): Promise<{ count: number; items: Note[] }>
  openQuestions(): Promise<{ items: Note[] }>
  searchNotes(params: {
    kind?: string
    status?: string
    q?: string
    limit?: number
  }): Promise<{ items: Note[]; counts: { total: number; open: number; week: number } }>
  deleteNote(id: string): Promise<void>

  // 周/月回顾
  reviewNext(type: 'weekly' | 'monthly'): Promise<ReviewNextDue>
  listReviews(type: 'weekly' | 'monthly'): Promise<{ items: Review[] }>
  submitReview(type: 'weekly' | 'monthly', answers: string[]): Promise<{ review: Review; awakened: Note[] }>

  // 习惯
  listHabits(): Promise<{ items: Habit[] }>
  listHabitLogs(days?: number): Promise<HabitLog[]>
  createHabit(input: { name: string; frequency: 'daily' | 'weekly'; weeklyTarget?: number }): Promise<Habit>
  logHabit(habitId: string, date?: string): Promise<HabitLog>
  undoHabitLog(habitId: string, date?: string): Promise<void>
  pauseHabit(habitId: string, reason?: string): Promise<{ habit: Habit; hint: string | null }>
  resumeHabit(habitId: string): Promise<Habit>
  archiveHabit(habitId: string): Promise<Habit>
}

let cachedStore: Store | null = null

export function createStore(): Store {
  if (cachedStore) return cachedStore
  cachedStore = {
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
    saveLayerDraft: (bookId, layer, content, touched) =>
      wrap(async () => (await api.saveLayer(bookId, layer, content, touched)).layer),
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
    insights: () => wrap(() => api.insights()),
    onboardingStatus: () => wrap(() => api.onboardingStatus()),
    health: () => wrap(() => api.health()),
    exportData: () => wrap(() => api.exportData()),
    importData: (payload) => wrap(() => api.importData(payload)),
    resetAll: () => wrap(() => api.resetAll()),

    // ---- 扎根：目标 ----
    listGoals: () => wrap(() => api.listGoals()),
    createGoal: (input) => wrap(() => api.createGoal(input)),
    getGoalDetail: (id) => wrap(() => api.getGoalDetail(id)),
    updateStepStatus: (goalId, seq, status) => wrap(() => api.updateStepStatus(goalId, seq, status)),
    submitGoalReview: (goalId, input) => wrap(() => api.submitGoalReview(goalId, input)),
    markGoalDone: (goalId, input) => wrap(() => api.markGoalDone(goalId, input)),
    abandonGoal: (goalId, farewell) => wrap(() => api.abandonGoal(goalId, farewell)),
    pauseGoal: (goalId) => wrap(() => api.pauseGoal(goalId)),
    resumeGoal: (goalId) => wrap(() => api.resumeGoal(goalId)),

    // ---- 扎根：反思 ----
    getReflection: (date) => wrap(() => api.getReflection(date)),
    submitReflection: (input) => wrap(() => api.submitReflection(input)),
    listReflections: (limit) => wrap(async () => (await api.listReflections(limit)).items),

    // ---- 扎根：笔记 ----
    createNote: (input) => wrap(() => api.createNote(input)),
    updateNote: (id, content) => wrap(() => api.updateNote(id, content)),
    graduateNote: (id, kind) => wrap(() => api.graduateNote(id, kind)),
    weekQuestions: () => wrap(() => api.weekQuestions()),
    openQuestions: () => wrap(() => api.openQuestions()),
    searchNotes: (params) => wrap(() => api.searchNotes(params)),
    deleteNote: (id) => wrap(() => api.deleteNote(id)),

    // ---- 扎根：周/月回顾 ----
    reviewNext: (type) => wrap(() => api.reviewNext(type)),
    listReviews: (type) => wrap(() => api.listReviews(type)),
    submitReview: (type, answers) => wrap(() => api.submitReview(type, answers)),

    // ---- 扎根：习惯 ----
    listHabits: () => wrap(() => api.listHabits()),
    listHabitLogs: (days) => wrap(async () => (await api.listHabitLogs(days)).items),
    createHabit: (input) => wrap(() => api.createHabit(input)),
    logHabit: (habitId, date) => wrap(() => api.logHabit(habitId, date)),
    undoHabitLog: (habitId, date) => wrap(() => api.undoHabitLog(habitId, date)),
    pauseHabit: (habitId, reason) => wrap(() => api.pauseHabit(habitId, reason)),
    resumeHabit: (habitId) => wrap(() => api.resumeHabit(habitId)),
    archiveHabit: (habitId) => wrap(() => api.archiveHabit(habitId)),
  }
  return cachedStore
}
