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
  LAYER_COUNT,
  MAX_DEEP_READING,
  RECALL_INTERVALS_DAYS,
  RECALL_OVERDUE_GRACE_DAYS,
} from './types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('模块表面', () => {
  it('常量取值正确', () => {
    expect(RECALL_INTERVALS_DAYS).toEqual([3, 7, 15])
    expect(RECALL_OVERDUE_GRACE_DAYS).toBe(7)
    expect(MAX_DEEP_READING).toBe(3)
    expect(LAYER_COUNT).toBe(5)
  })
})

describe('createStore', () => {
  it('暴露完整 API 表面', () => {
    const store = createStore()
    const api = store as unknown as Record<string, unknown>
    for (const m of [
      'addBook', 'softDeleteBook', 'restoreBook', 'hardDeleteBook',
      'enterBookDetail', 'listBooks', 'getBookDetail',
      'saveLayerDraft', 'completeLayer',
      'submitRecall', 'listRecalls',
      'addStuckPoint', 'resolveStuckPoint',
      'dashboard', 'exportData', 'importData', 'resetAll',
    ]) expect(typeof api[m]).toBe('function')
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
