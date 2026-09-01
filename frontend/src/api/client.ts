/* ============================================================
 * src/api/client.ts —— API 客户端（fetch 封装）
 * 契约：docs/api-design.md
 * baseURL：import.meta.env.VITE_API_BASE（默认 /api，走 Vite proxy）
 * 业务错误：非 2xx 时抛 ApiError { code, message }
 * ============================================================ */

export interface ApiErrorShape {
  code: string
  message: string
}

export class ApiError extends Error {
  code: string
  status: number

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const BASE = import.meta.env.VITE_API_BASE ?? '/api'

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { method = 'GET', body } = options
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '无法连接服务器，请确认后端已启动')
  }

  if (res.status === 204) return undefined as T

  let data: unknown = null
  const text = await res.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    const err = (data as { error?: ApiErrorShape })?.error
    throw new ApiError(res.status, err?.code ?? 'UNKNOWN', err?.message ?? `请求失败(${res.status})`)
  }
  return data as T
}

export const api = {
  // 书籍
  listBooks: (status?: string) =>
    request<{ items: import('../store/types').Book[] }>(
      `/books${status ? `?status=${encodeURIComponent(status)}` : ''}`,
    ),
  addBook: (input: { title: string; author?: string; mode?: 'light' | 'deep' }) =>
    request<import('../store/types').Book>('/books', { method: 'POST', body: input }),
  getBookDetail: (id: string) =>
    request<import('../store/types').BookDetail>(`/books/${id}`),
  hardDeleteBook: (id: string) =>
    request<void>(`/books/${id}`, { method: 'DELETE' }),
  enterBook: (id: string) =>
    request<{ book: import('../store/types').Book; warning: 'LIMIT' | null }>(
      `/books/${id}/enter`,
      { method: 'POST' },
    ),
  abandonBook: (id: string, reason?: string) =>
    request<import('../store/types').Book>(`/books/${id}/abandon`, { method: 'POST', body: { reason } }),
  restoreBook: (id: string) =>
    request<import('../store/types').Book>(`/books/${id}/restore`, { method: 'POST' }),
  uploadCover: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return fetch(`${BASE}/books/${id}/cover`, {
      method: 'POST',
      body: form,
    }).then(async (res) => {
      const text = await res.text()
      const data = text ? JSON.parse(text) : null
      if (!res.ok) {
        const err = (data as { error?: ApiErrorShape })?.error
        throw new ApiError(res.status, err?.code ?? 'UNKNOWN', err?.message ?? `上传失败(${res.status})`)
      }
      return data as import('../store/types').Book
    }).catch((e) => {
      if (e instanceof ApiError) throw e
      throw new ApiError(0, 'NETWORK', '无法连接服务器，请确认后端已启动')
    })
  },

  // 层
  saveLayer: (bookId: string, layer: number, content: string, touched?: string) =>
    request<{ layer: import('../store/types').Layer; book: import('../store/types').Book }>(
      `/books/${bookId}/layers/${layer}`,
      { method: 'PUT', body: { content, touched, action: 'save' } },
    ),
  completeLayer: (bookId: string, layer: number) =>
    request<{ layer: import('../store/types').Layer; book: import('../store/types').Book }>(
      `/books/${bookId}/layers/${layer}`,
      { method: 'PUT', body: { action: 'complete' } },
    ),

  // 闪回
  listRecalls: (bookId: string) =>
    request<{ completed: import('../store/types').Recall[]; nextDue: import('../store/types').RecallNextDue | null }>(
      `/books/${bookId}/recalls`,
    ),
  submitRecall: (bookId: string, example: string) =>
    request<import('../store/types').Recall>(`/books/${bookId}/recalls`, {
      method: 'POST',
      body: { example },
    }),

  // 卡住点
  addStuckPoint: (bookId: string, input: { layer: number; location?: string; question: string }) =>
    request<import('../store/types').StuckPoint>(`/books/${bookId}/stuck-points`, {
      method: 'POST',
      body: input,
    }),
  resolveStuckPoint: (id: string, answer?: string) =>
    request<import('../store/types').StuckPoint>(`/stuck-points/${id}`, {
      method: 'PATCH',
      body: { answer },
    }),

  // 看板
  dashboard: () => request<import('../store/types').Dashboard>(`/dashboard`),
  health: () => request<{ status: string; time?: string }>(`/health`),
  insights: () => request<import('../store/types').Insights>(`/insights`),
  onboardingStatus: () => request<import('../store/types').OnboardingStatus>(`/onboarding`),

  // ---- 扎根（Zhagen）----

  // 目标
  listGoals: () =>
    request<{
      items: import('../store/types').Goal[]
      activeCount: number
    }>(`/goals`),
  createGoal: (input: {
    title: string
    category: import('../store/types').GoalCategory
    reason?: string
    steps: string[]
    rewardKind?: 'spend' | 'rest' | null
    rewardAmount?: number | null
    reviewIntervalDays?: number
  }) => request<import('../store/types').Goal>('/goals', { method: 'POST', body: input }),
  getGoalDetail: (id: string) =>
    request<{
      goal: import('../store/types').Goal
      steps: import('../store/types').GoalStep[]
      reviews: import('../store/types').GoalReview[]
    }>(`/goals/${id}`),
  updateStepStatus: (goalId: string, seq: number, status: 'todo' | 'doing' | 'done') =>
    request<import('../store/types').GoalStep>(`/goals/${goalId}/steps/${seq}`, {
      method: 'PATCH',
      body: { status },
    }),
  submitGoalReview: (goalId: string, input: { progress: string; blocked: string; nextAction: string }) =>
    request<{ review: import('../store/types').GoalReview; hint: string | null }>(
      `/goals/${goalId}/reviews`,
      { method: 'POST', body: input },
    ),
  markGoalDone: (goalId: string, input?: { rewardKind?: 'spend' | 'rest'; rewardAmount?: number }) =>
    request<import('../store/types').Goal>(`/goals/${goalId}/done`, { method: 'POST', body: input }),
  abandonGoal: (goalId: string, farewell?: string) =>
    request<import('../store/types').Goal>(`/goals/${goalId}/abandon`, {
      method: 'POST',
      body: { farewell },
    }),
  pauseGoal: (goalId: string) =>
    request<import('../store/types').Goal>(`/goals/${goalId}/pause`, { method: 'POST' }),
  resumeGoal: (goalId: string) =>
    request<import('../store/types').Goal>(`/goals/${goalId}/resume`, { method: 'POST' }),

  // 反思
  getReflection: (date: string) =>
    request<import('../store/types').Reflection>(`/reflections/${date}`),
  submitReflection: (input: Partial<import('../store/types').Reflection>) =>
    request<import('../store/types').Reflection>('/reflections', {
      method: 'POST',
      body: input,
    }),

  // 笔记（捕捉 / 问题池）
  createNote: (input: {
    content: string
    kind: 'capture' | 'question'
    linkedBookId?: string | null
    linkedGoalId?: string | null
  }) => request<import('../store/types').Note>('/notes', { method: 'POST', body: input }),
  updateNote: (id: string, content: string) =>
    request<import('../store/types').Note>(`/notes/${id}`, { method: 'PATCH', body: { content } }),
  graduateNote: (id: string, kind: 'figured' | 'let_go') =>
    request<import('../store/types').Note>(`/notes/${id}/graduate`, {
      method: 'POST',
      body: { kind },
    }),
  weekQuestions: () =>
    request<{ count: number; items: import('../store/types').Note[] }>(`/notes/questions/week`),
  openQuestions: () =>
    request<{ items: import('../store/types').Note[] }>(`/notes/questions`),

  // 笔记管理台（检索 / 删除）
  searchNotes: (params: { kind?: string; status?: string; q?: string; limit?: number }) => {
    const qs = new URLSearchParams()
    if (params.kind) qs.set('kind', params.kind)
    if (params.status) qs.set('status', params.status)
    if (params.q) qs.set('q', params.q)
    if (params.limit) qs.set('limit', String(params.limit))
    const suffix = qs.toString()
    return request<{
      items: import('../store/types').Note[]
      counts: { total: number; open: number; week: number }
    }>(`/notes${suffix ? `?${suffix}` : ''}`)
  },
  deleteNote: (id: string) => request<void>(`/notes/${id}`, { method: 'DELETE' }),

  // 反思列表（管理台复盘页）
  listReflections: (limit?: number) =>
    request<{ items: import('../store/types').Reflection[] }>(
      `/reflections${limit ? `?limit=${limit}` : ''}`,
    ),

  // 周/月回顾
  reviewNext: (type: 'weekly' | 'monthly') =>
    request<import('../store/types').ReviewNextDue>(`/reviews/next?type=${type}`),
  listReviews: (type: 'weekly' | 'monthly') =>
    request<{ items: import('../store/types').Review[] }>(`/reviews?type=${type}`),
  submitReview: (type: 'weekly' | 'monthly', answers: string[]) =>
    request<{
      review: import('../store/types').Review
      awakened: import('../store/types').Note[]
    }>('/reviews', { method: 'POST', body: { type, answers } }),

  // 习惯
  listHabits: () =>
    request<{ items: import('../store/types').Habit[] }>(`/habits`),
  listHabitLogs: (days?: number) =>
    request<{ items: import('../store/types').HabitLog[] }>(
      `/habits/logs${days ? `?days=${days}` : ''}`,
    ),
  createHabit: (input: {
    name: string
    frequency: 'daily' | 'weekly'
    weeklyTarget?: number
  }) => request<import('../store/types').Habit>('/habits', { method: 'POST', body: input }),
  logHabit: (habitId: string, date?: string) =>
    request<import('../store/types').HabitLog>(`/habits/${habitId}/log`, {
      method: 'POST',
      body: date ? { date } : undefined,
    }),
  undoHabitLog: (habitId: string, date?: string) =>
    request<void>(`/habits/${habitId}/log${date ? `?date=${date}` : ''}`, { method: 'DELETE' }),
  pauseHabit: (habitId: string, reason?: string) =>
    request<{ habit: import('../store/types').Habit; hint: string | null }>(
      `/habits/${habitId}/pause`,
      { method: 'POST', body: reason ? { reason } : undefined },
    ),
  resumeHabit: (habitId: string) =>
    request<import('../store/types').Habit>(`/habits/${habitId}/resume`, { method: 'POST' }),
  archiveHabit: (habitId: string) =>
    request<import('../store/types').Habit>(`/habits/${habitId}/archive`, { method: 'POST' }),

  // 导入导出 / 重置
  exportData: () => request<import('../store/types').ExportPayload>(`/export`),
  importData: (payload: unknown) =>
    request<{ imported: number; ignored: number; message: string }>('/import', {
      method: 'POST',
      body: payload,
    }),
  resetAll: () => request<void>('/reset', { method: 'POST' }),
}

export { BASE }
