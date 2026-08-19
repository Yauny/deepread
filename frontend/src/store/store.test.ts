/* ============================================================
 * store.test.ts —— 前端数据层测试（Vitest）
 * 运行：npm test（= vitest run）
 * store 已改为 API 客户端，测试聚焦：
 *   1) Store 接口面完整
 *   2) ApiError → StoreError 错误映射（mock fetch）
 *   3) 类型常量
 * ============================================================ */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/api/client'
import { createStore, StoreError } from './store'
import {
  GOAL_REVIEW_INTERVALS,
  LAYER_COUNT,
  MAX_ACTIVE_GOALS,
  MAX_ACTIVE_HABITS,
  MAX_DEEP_READING,
  RECALL_INTERVALS_DAYS,
  RECALL_OVERDUE_GRACE_DAYS,
  REVIEW_QUESTIONS,
} from './types'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('模块表面', () => {
  it('常量取值正确', () => {
    expect(RECALL_INTERVALS_DAYS).toEqual([3, 7, 15])
    expect(RECALL_OVERDUE_GRACE_DAYS).toBe(7)
    expect(MAX_DEEP_READING).toBe(3)
    expect(LAYER_COUNT).toBe(5)
    expect(MAX_ACTIVE_GOALS).toBe(3)
    expect(MAX_ACTIVE_HABITS).toBe(3)
    expect(GOAL_REVIEW_INTERVALS).toEqual([7, 14, 30])
  })

  it('周回顾六问对齐 PRD §5.6', () => {
    expect(REVIEW_QUESTIONS).toHaveLength(6)
    expect(REVIEW_QUESTIONS[0]).toContain('最重要的一件事')
    expect(REVIEW_QUESTIONS[4]).toContain('想做但没做')
    expect(REVIEW_QUESTIONS[5]).toContain('下周最想推进')
  })
})

describe('createStore', () => {
  it('暴露完整 API 表面', () => {
    const store = createStore()
    const api = store as unknown as Record<string, unknown>
    for (const m of [
      'addBook', 'softDeleteBook', 'restoreBook', 'hardDeleteBook',
      'enterBookDetail', 'listBooks', 'getBookDetail', 'uploadCover',
      'saveLayerDraft', 'completeLayer',
      'submitRecall', 'listRecalls',
      'addStuckPoint', 'resolveStuckPoint',
      'dashboard', 'insights', 'onboardingStatus', 'exportData', 'importData', 'resetAll',
      // 扎根：目标
      'listGoals', 'createGoal', 'getGoalDetail', 'updateStepStatus',
      'submitGoalReview', 'markGoalDone', 'abandonGoal', 'pauseGoal', 'resumeGoal',
      // 扎根：反思 / 笔记 / 回顾 / 习惯
      'getReflection', 'submitReflection',
      'createNote', 'updateNote', 'graduateNote', 'weekQuestions', 'openQuestions',
      'reviewNext', 'listReviews', 'submitReview',
      'listHabits', 'createHabit', 'logHabit', 'undoHabitLog',
      'pauseHabit', 'resumeHabit', 'archiveHabit',
    ]) expect(typeof api[m]).toBe('function')
  })

  it('saveLayerDraft 透传 touched 感触位', async () => {
    const body = vi.fn()
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).endsWith('/layers/3')) body(JSON.parse(String(init?.body)))
      return new Response(
        JSON.stringify({ layer: { id: 'l1', layer: 3, content: '论点', touched: '想起奶奶' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }))
    const store = createStore()
    const res = await store.saveLayerDraft('b1', 3, '论点', '想起奶奶')
    expect(res.touched).toBe('想起奶奶')
    expect(body).toHaveBeenCalledWith(
      expect.objectContaining({ content: '论点', touched: '想起奶奶' }),
    )
  })
})

describe('错误映射', () => {
  it('ApiError → StoreError（携带 code/status）', () => {
    const err = new ApiError(409, 'LIMIT_REACHED', '深耕一本书再开启下一本吧')
    const se = new StoreError(err)
    expect(se).toBeInstanceOf(Error)
    expect(se.code).toBe('LIMIT_REACHED')
    expect(se.status).toBe(409)
    expect(se.message).toContain('深耕')
  })

  it('网络失败映射为 NETWORK 错误', async () => {
    // mock fetch 抛网络错误
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const store = createStore()
    await expect(store.listBooks()).rejects.toMatchObject({
      name: 'StoreError',
      code: 'NETWORK',
    })
  })

  it('后端业务错误映射为 StoreError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 'LIMIT_REACHED', message: '你已同时深读3本' } }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    const store = createStore()
    await expect(store.addBook({ title: 'x' })).rejects.toMatchObject({
      code: 'LIMIT_REACHED',
      status: 409,
    })
  })

  it('成功响应透传数据', async () => {
    const fakeBook = { id: 'b1', title: '刻意练习', author: '', status: 'pending' }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(fakeBook), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )
    const store = createStore()
    await expect(store.addBook({ title: '刻意练习' })).resolves.toEqual(fakeBook)
  })
})
