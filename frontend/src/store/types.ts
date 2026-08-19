/* ============================================================
 * src/store/types.ts —— 前端实体类型（与后端 API 契约一致）
 * 契约：docs/api-design.md §2
 * ============================================================ */

export type BookStatus = 'pending' | 'deep_reading' | 'mastered' | 'abandoned'
export type LayerStatus = 'not_started' | 'draft' | 'completed'
export type BookMode = 'light' | 'deep'

/** 书籍 */
export interface Book {
  id: string
  title: string
  author: string
  cover?: string // 封面路径（/api/covers/xxx.jpg，空/缺失=无封面）
  status: BookStatus
  mode: BookMode // light=浅读（只记触动）/ deep=深耕（五层完整）
  modeLocked?: boolean // 派生：是否已动笔（模式锁定）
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
  touched?: string // 感触位（浅读专属，选填）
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
    type:
      | 'morrow_echo'
      | 'recall_due'
      | 'goal_review_due'
      | 'review_due'
      | 'continue_reading'
      | 'start_reading'
      | 'empty'
    book: Book | null
    action: 'review' | 'echo' | 'continue' | 'start' | null
    recall: { round: number; dueDate: string } | null
    goalId?: string | null
    goalTitle?: string | null
    reviewType?: 'weekly' | 'monthly' | null
    echoText?: string | null
  }
  dueRecalls: Array<{
    bookId: string
    bookTitle: string
    round: number
    dueDate: string
    overdueDays: number
  }>
  openStuckCount: number
  /** 昨晚"明天小事"回显（仅当天；null=无） */
  morrowEcho: string | null
  /** 问题池增量卡（"这周，你在想 N 件事"） */
  questionPool: {
    weekCount: number
    items: Note[]
  }
  /** 今日待办习惯（active 且今天未记录） */
  todoHabits: Habit[]
  /** 距最近反思的缺席天数 */
  absentDays: number
  /** 周/月回顾到期派生 */
  reviews: Array<{
    type: 'weekly' | 'monthly'
    round: number
    dueDate: string
    status: 'pending' | 'due' | 'overdue'
    overdueDays: number
  }>
}

// ---- 扎根（Zhagen）新实体 ----

/** 目标 */
export interface Goal {
  id: string
  title: string
  category: GoalCategory
  reason: string // 为什么重要（选填，详情页置顶展示）
  status: 'active' | 'paused' | 'done' | 'abandoned'
  rewardKind: 'spend' | 'rest' | null
  rewardAmount: number | null
  reviewIntervalDays: number
  lastReviewedAt: string | null
  abandonedReason: string
  createdAt: string
  updatedAt: string
  reviewDueDate?: string | null // 派生
  reviewDueStatus?: 'pending' | 'due' | 'overdue' | null
  doneSteps?: number
  totalSteps?: number
}

export type GoalCategory =
  | 'growth'
  | 'health'
  | 'career'
  | 'finance'
  | 'relationship'
  | 'other'

/** 目标步骤 */
export interface GoalStep {
  id: string
  goalId: string
  seq: number
  content: string
  status: 'todo' | 'doing' | 'done'
  updatedAt: string
}

/** 目标三问回顾 */
export interface GoalReview {
  id: string
  goalId: string
  progress: string
  blocked: string
  nextAction: string
  createdAt: string
}

/** 每日反思（日期归档制） */
export interface Reflection {
  id: string
  refDate: string // yyyy-MM-dd
  mood: number // 1-5
  highlight: string
  tomorrowSmall: string
  harvest: string
  stuck: string
  linkedBookId: string | null
  linkedGoalId: string | null
  createdAt: string
}

/** 闪念笔记（capture=闪念 / question=问题） */
export interface Note {
  id: string
  content: string
  kind: 'capture' | 'question'
  status: 'open' | 'graduated'
  graduatedKind: 'figured' | 'let_go' | null
  graduatedAt: string | null
  linkedBookId: string | null
  linkedGoalId: string | null
  createdAt: string
  updatedAt: string
  dormant?: boolean // 派生：沉睡（open 且 3 天未动）
}

/** 周/月回顾 */
export interface Review {
  id: string
  type: 'weekly' | 'monthly'
  answers: string // JSON 数组
  summary: string | null // 月回顾沉淀回望卡（JSON，0 不显示）
  createdAt: string
}

export interface ReviewNextDue {
  type: 'weekly' | 'monthly'
  questions: string[]
  round: number
  dueDate: string
  status: 'pending' | 'due' | 'overdue'
  overdueDays: number
}

/** 习惯 */
export interface Habit {
  id: string
  name: string
  frequency: 'daily' | 'weekly'
  weeklyTarget: number
  status: 'active' | 'paused' | 'archived'
  pausedCount: number
  lastPauseReason: string
  createdAt: string
  updatedAt: string
  weekDone?: number // 派生：本周完成次数
}

export interface HabitLog {
  id: string
  habitId: string
  logDate: string
  createdAt: string
}

/** 导出载荷（GET /api/export，12 表） */
export interface ExportPayload {
  schemaVersion: number
  exportedAt: string
  books: Book[]
  layers: Layer[]
  recalls: Recall[]
  stuckPoints: StuckPoint[]
  goals: Goal[]
  goalSteps: GoalStep[]
  goalReviews: GoalReview[]
  reflections: Reflection[]
  notes: Note[]
  reviews: Review[]
  habits: Habit[]
  habitLogs: HabitLog[]
}

/** 沉淀统计（GET /api/insights；0 不显示，度量沉淀不度量完成 Z24） */
export interface Insights {
  total: {
    reflections?: number
    notes?: number
    touched?: number
    layerContents?: number
    graduated?: number
  }
  week: number
}

/** onboarding 判定（GET /api/onboarding） */
export interface OnboardingStatus {
  needed: boolean
}

/** 常量（与后端一致） */
export const MAX_DEEP_READING = 3
export const LAYER_COUNT = 5
export const RECALL_INTERVALS_DAYS = [3, 7, 15] as const
export const RECALL_OVERDUE_GRACE_DAYS = 7
export const MAX_ACTIVE_GOALS = 3
export const MAX_ACTIVE_HABITS = 3
export const GOAL_REVIEW_INTERVALS = [7, 14, 30] as const
export const NOTE_DORMANT_DAYS = 3
/** 习惯分级温柔暂停点醒阈值（≥3 次） */
export const HABIT_PAUSE_HINT_THRESHOLD = 3
/** 周/月回顾六问模板（与后端一致，PRD §5.6） */
export const REVIEW_QUESTIONS = [
  '这周最重要的一件事（一句话）',
  '这周学到/悟到的，和生活有什么关系',
  '这周的你，有什么想讲给别人听的',
  '财务反思（选填）：这周最大的一笔消费是什么？值吗？',
  '自省（选填）：这周，有没有想做但没做的事？',
  '下周最想推进的一件事',
] as const
