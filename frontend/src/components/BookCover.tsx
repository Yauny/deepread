/* ============================================================
 * src/components/BookCover.tsx —— 书籍封面展示
 * 有封面：显示 /api/covers 图片；无封面：暖纸色系首字占位。
 * 占位配色按书名稳定哈希，不随刷新变化。
 * ============================================================ */

const PALETTES = [
  { bg: '#f0dcc8', ink: '#8a3e1e' }, // 赭橙
  { bg: '#e4efe4', ink: '#2f6f4f' }, // 苔绿
  { bg: '#e8eff7', ink: '#3a5f8a' }, // 墨蓝
  { bg: '#f7e9df', ink: '#9a4a2a' }, // 陶土
  { bg: '#efe7fb', ink: '#6b4fb0' }, // 靛紫
  { bg: '#e6f4f7', ink: '#2c6f7a' }, // 灰蓝
  { bg: '#faf0dc', ink: '#8a6414' }, // 金褐
  { bg: '#f9e9e6', ink: '#a03d2e' }, // 玫红
]

function hashTitle(title: string): number {
  let h = 0
  for (let i = 0; i < title.length; i++) {
    h = (h * 31 + title.charCodeAt(i)) >>> 0
  }
  return h
}

export default function BookCover({
  title,
  cover,
  size = 'md',
}: {
  title: string
  cover?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const palette = PALETTES[hashTitle(title || '书') % PALETTES.length]
  const first = (title || '书').trim().charAt(0) || '书'

  if (cover) {
    return <img className={`book-cover-img ${size}`} src={cover} alt={`《${title}》封面`} loading="lazy" />
  }

  return (
    <div
      className={`book-cover-ph ${size}`}
      style={{ background: palette.bg, color: palette.ink }}
      aria-hidden="true"
    >
      <span className="book-cover-ph-char">{first}</span>
    </div>
  )
}
