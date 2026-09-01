import { IconCalendar } from '@arco-design/web-react/icon'
import ComingSoon from './_ComingSoon'

/** 周计划 / 日程占位 */
export default function PlansView() {
  return (
    <ComingSoon
      eyebrow="即将到来"
      title="计划"
      desc="为下一段阅读提前留位。本周要读的书、要解的笔记、要做的步骤，在日历视图里一次看清——不靠意志力，靠排期。"
      bullets={[
        '周视图 · 拖拽排入在读书与笔记',
        '番茄块预约 · 与内卷统计互通',
        '回顾补卡：未完成的计划自动转入下一周',
      ]}
      icon={<IconCalendar />}
    />
  )
}
