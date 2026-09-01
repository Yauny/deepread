import { IconStorage } from '@arco-design/web-react/icon'
import ComingSoon from './_ComingSoon'

/** 历史快照占位（区别于复盘的主动反思，这里是被动回看） */
export default function RetrospectView() {
  return (
    <ComingSoon
      eyebrow="即将到来"
      title="回顾"
      desc="回看过去的自己。每天、每周、每月的快照被自动归档——某一天你写了什么、读到了哪里、卡在哪里，无需手记也能翻到。"
      bullets={[
        '时间轴 · 按天 / 周 / 月聚合',
        '快照对比 · 看变化而不是看数字',
        '跳转到当日笔记、读书、复盘',
      ]}
      icon={<IconStorage />}
    />
  )
}
