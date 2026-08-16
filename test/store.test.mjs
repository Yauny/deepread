/* ============================================================
 * store.test.mjs —— store.js 单元测试（node:test，零依赖）
 * 运行：npm test   （= node --test test/）
 * 当前为脚手架冒烟测试：验证模块表面与 API 契约。
 * 完整业务用例按 docs/test-plan.md §3（B/L/R/M/S/E 系列）
 * 在 Day 1-4 实现阶段逐个补齐。
 * ============================================================ */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createStore,
  STORAGE_KEY,
  BOOK_STATUS,
  LAYER_STATUS,
  RECALL_INTERVALS_DAYS,
  RECALL_OVERDUE_GRACE_DAYS,
  MAX_DEEP_READING,
} from '../js/store.js';

/** 内存假 localStorage（实现契约见 docs/test-plan.md §2.1） */
function createFakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _dump: () => Object.fromEntries(map),
  };
}

/** 固定起点假时钟，可推进（docs/test-plan.md §2.2） */
function createFakeClock(isoStart = '2026-08-16T00:00:00.000Z') {
  let t = Date.parse(isoStart);
  return { now: () => new Date(t), advance: (ms) => { t += ms; } };
}

test('模块表面：常量已导出且取值正确', () => {
  assert.equal(STORAGE_KEY, 'deepread:data:v1');
  assert.equal(BOOK_STATUS.PENDING, 'pending');
  assert.equal(BOOK_STATUS.DEEP_READING, 'deep_reading');
  assert.equal(BOOK_STATUS.MASTERED, 'mastered');
  assert.equal(BOOK_STATUS.ABANDONED, 'abandoned');
  assert.equal(LAYER_STATUS.NOT_STARTED, 'not_started');
  assert.equal(LAYER_STATUS.DRAFT, 'draft');
  assert.equal(LAYER_STATUS.COMPLETED, 'completed');
  assert.deepEqual(RECALL_INTERVALS_DAYS, [3, 7, 15]);
  assert.equal(RECALL_OVERDUE_GRACE_DAYS, 7);
  assert.equal(MAX_DEEP_READING, 3);
});

test('createStore 可实例化并暴露完整 API 表面', () => {
  const clock = createFakeClock();
  const store = createStore({ storage: createFakeStorage(), now: clock.now });

  // 书籍 CRUD
  for (const m of [
    'addBook', 'softDeleteBook', 'restoreBook', 'hardDeleteBook',
    'enterBookDetail',
  ]) assert.equal(typeof store[m], 'function', `${m} 应为函数`);

  // 层
  for (const m of ['saveLayerDraft', 'completeLayer', 'getLayerStatus'])
    assert.equal(typeof store[m], 'function', `${m} 应为函数`);

  // 闪回
  for (const m of ['submitRecall', 'listDueRecalls', 'listOverdueBooks'])
    assert.equal(typeof store[m], 'function', `${m} 应为函数`);

  // 卡住点
  for (const m of ['addStuckPoint', 'resolveStuckPoint'])
    assert.equal(typeof store[m], 'function', `${m} 应为函数`);

  // 判定 / 导入导出 / 设置
  for (const m of ['isMastered', 'exportData', 'importData', 'resetAll'])
    assert.equal(typeof store[m], 'function', `${m} 应为函数`);
});

test('假存储与假时钟可用（测试基建自检）', () => {
  const storage = createFakeStorage();
  storage.setItem('k', 'v');
  assert.equal(storage.getItem('k'), 'v');
  assert.deepEqual(storage._dump(), { k: 'v' });

  const clock = createFakeClock();
  assert.equal(clock.now().toISOString(), '2026-08-16T00:00:00.000Z');
  clock.advance(3 * 86400000);
  assert.equal(clock.now().toISOString(), '2026-08-19T00:00:00.000Z');
});
