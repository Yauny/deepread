/* ============================================================
 * ui.js —— DOM 工具：toast / 弹窗 / HTML 转义 / 日期格式化
 * 依赖 css/style.css 中的 .toast / .modal 样式。
 * ============================================================ */

/** 将用户内容转义为安全 HTML（防 XSS，所有 innerHTML 必过） */
export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** 顶部轻提示，自动消失 */
export function toast(message, { duration = 2500 } = {}) {
  // TODO：注入 .toast-container（首调时创建），插入 .toast，到期移除
}

/**
 * 通用确认弹窗（Promise 化）。
 * @param {{title: string, message?: string, confirmText?: string, danger?: boolean}} opts
 * @returns {Promise<boolean>} resolve(true)=确认 / false=取消
 */
export function confirmDialog(opts) {
  // TODO：注入 .modal-mask/.modal，返回 Promise
  return Promise.resolve(false);
}

/**
 * 通用输入弹窗（如放弃原因 / 卡住点答案，均可选填）。
 * @returns {Promise<string|null>} 输入内容；取消为 null
 */
export function promptDialog(opts) {
  // TODO
  return Promise.resolve(null);
}

/**
 * 日期格式化（展示用，本地时区）。
 * @param {string|Date} iso UTC ISO 字符串或 Date
 * @returns {string} 如 "2026年8月19日"
 */
export function formatDate(iso) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleDateString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

/** 相对时间：距今 X 天（逾期天数 / 倒计时） */
export function daysFromNow(iso, now = new Date()) {
  const diff = now.getTime() - new Date(iso).getTime();
  return Math.floor(diff / 86400000);
}
