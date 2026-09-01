import type { ReactNode } from 'react'

interface Props {
  eyebrow: string
  title: string
  desc: string
  bullets: string[]
  icon?: ReactNode
}

/**
 * 即将到来占位页：菜单已就位，功能还在路上，避免空 404。
 * 视觉：暖纸卡片 + 小字眉标 + 大标题 + 描述 + 三条预告。
 */
export default function ComingSoon({ eyebrow, title, desc, bullets, icon }: Props) {
  return (
    <section className="admin-coming">
      <p className="admin-coming-eyebrow">{eyebrow}</p>
      {icon ? <div className="admin-coming-icon" aria-hidden="true">{icon}</div> : null}
      <h2 className="admin-coming-title">{title}</h2>
      <p className="admin-coming-desc">{desc}</p>
      <ul className="admin-coming-bullets">
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </section>
  )
}
