import { IconFire } from '@arco-design/web-react/icon'
import ComingSoon from './_ComingSoon'

/** 投入度 / 专注统计页占位 */
export default function InvestView() {
  return (
    <ComingSoon
      eyebrow="即将到来"
      title="内卷"
      desc="把「卷」变成可见的曲线，而不是情绪。专注投入统计：从每日深读分钟数、番茄钟，到按书聚合的时间分布与停滞告警。"
      bullets={[
        '每日深读分钟数 · 番茄钟计时',
        '按书聚合：投入时长分布与停滞告警',
        '周月对比 · 与目标挂钩',
      ]}
      icon={<IconFire />}
    />
  )
}
