/* ============================================================
 * store.js —— 数据层（业务规则唯一出口）
 * ------------------------------------------------------------
 * 纯逻辑模块：不引用 window / document / localStorage 全局，
 * 存储与时钟均通过参数注入，保证可在 Node 中直接单测。
 *
 * 实现契约见 docs/database-design.md §8 与 docs/state-machine.md。
 * 本文件当前为脚手架骨架（方法体待 Day 1 实现）。
 * ============================================================ */

/** localStorage 单键名（带版本号，迁移用） */
export const STORAGE_KEY = 'deepread:data:v1';

/** 书籍状态 */
export const BOOK_STATUS = Object.freeze({
  PENDING: 'pending',        // 待开始
  DEEP_READING: 'deep_reading', // 深读中
  MASTERED: 'mastered',      // 已读透
  ABANDONED: 'abandoned',    // 已放弃
});

/** 层状态 */
export const LAYER_STATUS = Object.freeze({
  NOT_STARTED: 'not_started',
  DRAFT: 'draft',
  COMPLETED: 'completed',
});

/** 闪回间隔（天）：第 1/2/3 次距上次提交（或 L1 完成） */
export const RECALL_INTERVALS_DAYS = Object.freeze([3, 7, 15]);

/** 闪回逾期宽限期（天）：超过则不再催促 */
export const RECALL_OVERDUE_GRACE_DAYS = 7;

/** 深读中上限 */
export const MAX_DEEP_READING = 3;

/**
 * 创建数据层实例。
 * @param {Object} opts
 * @param {Storage} opts.storage 兼容 localStorage 的对象（测试传内存实现）
 * @param {() => Date} [opts.now] 时钟函数，默认 new Date
 * @returns {import('./store.js').Store}
 */
export function createStore({ storage, now = () => new Date() } = {}) {
  // TODO(Day 1, 任务 1.1-1.6)：实现数据读写、损坏兜底、全部业务方法。
  // 验收标准见 docs/test-plan.md 用例 B/E/L/R/M/S 系列。
  return {
    // ---- 书籍 ----
    addBook,          // B1-B4
    softDeleteBook,   // B7, B10
    restoreBook,      // B8
    hardDeleteBook,   // B9
    enterBookDetail,  // B5, B6

    // ---- 层 ----
    saveLayerDraft,   // L1b, L4
    completeLayer,    // L2, L6
    getLayerStatus,   // 未开始/草稿/已完成/锁定

    // ---- 闪回 ----
    submitRecall,     // R1-R6, R10
    listDueRecalls,   // R7
    listOverdueBooks, // R8, R9

    // ---- 卡住点 ----
    addStuckPoint,    // S1-S3
    resolveStuckPoint,// S4

    // ---- 判定 ----
    isMastered,       // M1-M5

    // ---- 导入导出 / 设置 ----
    exportData,       // E1
    importData,       // E2-E5
    resetAll,         // E7
  };
}

function addBook() { throw new Error('Not implemented (Day 1)'); }
function softDeleteBook() { throw new Error('Not implemented (Day 1)'); }
function restoreBook() { throw new Error('Not implemented (Day 1)'); }
function hardDeleteBook() { throw new Error('Not implemented (Day 1)'); }
function enterBookDetail() { throw new Error('Not implemented (Day 1)'); }
function saveLayerDraft() { throw new Error('Not implemented (Day 2)'); }
function completeLayer() { throw new Error('Not implemented (Day 2)'); }
function getLayerStatus() { throw new Error('Not implemented (Day 2)'); }
function submitRecall() { throw new Error('Not implemented (Day 3)'); }
function listDueRecalls() { throw new Error('Not implemented (Day 3)'); }
function listOverdueBooks() { throw new Error('Not implemented (Day 3)'); }
function addStuckPoint() { throw new Error('Not implemented (Day 4)'); }
function resolveStuckPoint() { throw new Error('Not implemented (Day 4)'); }
function isMastered() { throw new Error('Not implemented (Day 4)'); }
function exportData() { throw new Error('Not implemented (Day 1)'); }
function importData() { throw new Error('Not implemented (Day 1)'); }
function resetAll() { throw new Error('Not implemented (Day 1)'); }
