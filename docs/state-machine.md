# 状态机与业务规则（State Machine）

> 项目：深读（DeepRead）MVP v1.0
> 依据：`PRD-v2.md` 第四、五、七章
> 状态：已评审，可进入实现
> 日期：2026

---

## 1. 书籍状态机

```
                    ┌────────────┐
                    │  abandoned │◄──────────────┐
                    │  (已放弃)   │               │ 软删除
                    └─────┬──────┘               │ (保留全部进度)
                          │ 恢复(restore)        │
                          ▼                      │
  添加(addBook) ──► ┌────────────┐   进入详情页   │
                    │  pending   │──────────────►│
                    │  (待开始)   │   enterDetail │
                    └─────┬──────┘               │
                          │                      │
                          ▼                      │
                    ┌────────────┐───────────────┘
        ┌──────────►│ deep_reading│ (深读中, ≤3本)
        │           └─────┬──────┘
        │ 判定失败(还差条件) │  判定成功: 四层+3闪回+教出层全完成
        │                 ▼
        └─────────────────┴──► ┌──────────┐
                               │ mastered │ (已读透 → 成果页)
                               └──────────┘
```

### 1.1 状态定义

| 状态 | 含义 | 关联数据保留 |
|------|------|-------------|
| `pending` | 待开始（添加后默认） | 5 条层记录已建（全 not_started），无闪回/卡住点 |
| `deep_reading` | 深读中（进入详情页即转） | 全部保留 |
| `mastered` | 已读透（判定达标自动转） | 全部保留，详情页展示"毕业证书" |
| `abandoned` | 已放弃（软删除） | 全部保留（层/闪回/卡住点），可恢复 |

### 1.2 转移规则

| 转移 | 触发动作 | 前置条件 | 后置动作 |
|------|----------|----------|----------|
| → pending | `addBook` | 书名非空；`deep_reading` 数量 < 3（否则拒绝添加） | 创建 book + 5 条 layer；`currentLayer = 1` |
| pending → deep_reading | `enterBookDetail` | 无（进入即转，PRD 决策 #1） | `updatedAt` 更新；若已达 3 本上限 → 返回警告但**可进入**，L1 锁定不可编辑 |
| deep_reading → mastered | 自动判定（`isMastered`） | 四层全 completed + 3 次闪回全提交 + L5 completed | `status = 'mastered'`，移入"已读透"Tab |
| 任意非 abandoned → abandoned | `softDeleteBook` | 弹窗确认 + 可选原因 | `status='abandoned'`, `abandonedReason=原因` |
| abandoned → pending | `restoreBook` | 无 | `status='pending'`，**层/闪回/卡住点进度原样保留**；恢复后进入详情页再转 deep_reading |
| 任意 → 物理删除 | `hardDeleteBook` | 二次确认 | 级联删除 layers/recalls/stuckPoints |

**3 本上限双重检查（PRD 4.1）：**
1. `addBook` 时：`count(deep_reading) >= 3` → 拒绝，提示"深耕一本书再开启下一本吧，你已同时深读3本"；
2. `enterBookDetail` 时：`count(deep_reading) >= 3`（且当前书是 pending）→ 仍转 deep_reading 但返回 `{ warning: 'LIMIT' }`，UI 显示警告横幅"请先完成一本再进行下一本"，该书 L1 不可编辑。

---

## 2. 层状态机（每本书 5 层，含教出层）

```
                    ┌───────────┐
  创建(5条全建) ────►│not_started│
                    └─────┬─────┘
                          │ saveLayerDraft(内容非空)
                          ▼
                    ┌───────────┐   completeLayer   ┌───────────┐
                    │   draft   │──────────────────►│ completed │
                    │  (草稿)    │                   │ (只读定格) │
                    └───────────┘                   └───────────┘
```

### 2.1 规则

| 规则 | 说明 |
|------|------|
| 顺序解锁 | 第 N 层可写 ⟺ 第 N-1 层 `completed`；L1 需 `deep_reading` 且未超上限 |
| 草稿 | 任意时刻可保存（`saveLayerDraft`），不改变层进度 |
| 完成 | 仅 `draft`（或内容非空）可 `completeLayer`；完成后**只读**（PRD 决策 #3"提交即定格"） |
| 教出层 L5 | 四层全完成后解锁，**无时间锁**，与闪回并行（PRD 决策 #5） |
| 锁定交互 | 点击未解锁层 → 提示"先完成第X层，再来看这里" |
| 层进度指示 | 未开始 → 进行中（有草稿）→ 已完成（详情页入口显示） |

### 2.2 完成当前层的后置动作

| 层 | 后置动作 |
|----|----------|
| L1 | 记录 `completedAt`；**第 1 次闪回计时开始**（惰性：不落库，派生） |
| L2 / L3 / L4 | 仅标记完成，更新 `currentLayer` |
| L5 教出层 | 标记完成；配合 3 次闪回完成 → 触发 mastered 判定 |

`currentLayer` 语义：**第一个未 completed 的层号**（1-5）；全部完成后为 5（或 6 表示全完成，实现时定义）。

---

## 3. 闪回状态机（惰性派生，无持久 pending）

```
L1完成 ──► 第1次到期(L1完成+3天) ──submit──► 第2次到期(+7天) ──submit──► 第3次到期(+15天) ──submit──► 全部完成
              (pending)              (pending)                    (pending)              (completed)
                 │ overdue(>7天)        │ overdue                      │ overdue
                 ▼                      ▼                              ▼
              "已逾期X天"(橙色)       "已逾期X天"                    "已逾期X天"（不再催促）
```

### 3.1 规则

| 规则 | 说明 |
|------|------|
| 触发 | 提交第 N-1 次（或 L1 完成）后，`now >= dueDate` 才允许提交第 N 次 |
| 提前提交 | 未到期时 UI 显示倒计时，提交按钮禁用（store 同样校验，双保险） |
| 内容 | 第 1 次："用一句话复述核心"；第 2 次："结合最近生活举例"；第 3 次："准备讲哪三个要点"（PRD 决策 #6） |
| 逾期 | `now >= dueDate + 7天` 仍未提交 → `overdue=true`，首页不再催促，书列表橙色警告"已逾期X天" |
| 进度 | 详情页显示 x/3 |
| 记录区 | 已提交的闪回按时间倒序展示在详情页"闪回记录区" |

### 3.2 首页提醒分层（PRD 4.5）

| 优先级 | 场景 | 卡片 |
|--------|------|------|
| 1 | 有到期且未逾期 7 天的闪回 | 主卡"今日聚焦"显示该书 + [立即复习] |
| 2 | 无闪回到期 → 深读中第一本（按 updatedAt 倒序） | 主卡 [继续阅读] |
| 3 | 深读中为空 → 待开始第一本 | 主卡 [开始阅读] |
| 辅卡 | 所有到期闪回（可多条） | "闪回提醒"卡，每条 [立即复习] |
| 辅卡 | 存在未解决卡住点 | "有X个问题待解决"卡，[去看看] |

---

## 4. 读透判定（mastered）

```
isMastered(bookId) =
  layers[1..4].status 全部 == 'completed'
  && recalls(bookId).length == 3        // 3 次闪回全部提交
  && layers[5].status == 'completed'    // 教出层完成
```

- 判定在每次"提交闪回 / 完成层"后自动执行；
- 达标 → `status = 'mastered'`，UI 提示"🎉 这本书已读透！已移入'已读透'列表"，移入"已读透"Tab；
- 详情页转为"毕业证书"视图（PRD 4.8）：书名/作者/阅读跨度 + 四层思考 + 3 次闪回例子 + 教出层讲稿 + 落款"这本书，变成了我的。"。

---

## 5. 卡住点（P1）

```
addStuckPoint(bookId, {layer, location, question})  ──►  { status: 'open' }
                                                          │
resolveStuckPoint(id, answer) ──►  { status: 'resolved', answer, resolvedAt }
```

| 规则 | 说明 |
|------|------|
| 添加入口 | 详情页顶部输入框；教出层内"这句我讲不明白"按钮 → 自动带 `layer=5` 添加 |
| 展示 | 详情页顶部黄色背景列表，按时间倒序 |
| 阻塞 | **不阻塞进度**（可带问题继续读），但详情页顶部显示"有X个问题待解决"横幅 |
| 解决 | 点击"已解决" → 输入答案（选填）→ resolved |

---

## 6. 全部动作清单（store 方法 → 前置/后置条件）

| 动作 | 前置条件（不满足则抛错/返回错误码） | 后置 |
|------|------------------------------------|------|
| addBook | title 非空；deep_reading < 3 | book + 5 layer 创建 |
| enterBookDetail | book 存在 | pending→deep_reading；超限返回 warning |
| saveLayerDraft | 层已解锁；书非 mastered/abandoned | not_started→draft |
| completeLayer | 层已解锁；有内容 | draft→completed，记 completedAt |
| submitRecall | 对应 round 已到期；example 非空 | 追加 recall，置 completed |
| addStuckPoint | question 非空；书存在 | 追加 open 卡住点 |
| resolveStuckPoint | 卡住点存在 | open→resolved |
| softDeleteBook | 书存在且非 abandoned | →abandoned |
| restoreBook | 书存在且 abandoned | →pending |
| hardDeleteBook | 二次确认（UI 层） | 级联删除 |
| exportData / importData / resetAll | — | 见数据库设计 §5/§8 |

---

## 7. 边界与异常

| 场景 | 处理 |
|------|------|
| 完成 L1 时书已 abandoned | 不允许（层操作前置校验状态） |
| 满 3 本时对 pending 书点"开始阅读" | 可进入但 L1 锁定 + 警告横幅 |
| 闪回到期但书已 mastered | 不再提醒（mastered 优先于闪回提醒） |
| 导入数据含外键悬空 | 丢弃悬空记录并提示 |
| localStorage 损坏 | 备份原串，重置为空库，toast 提示 |
| 恢复的书再次达到读透条件 | 重新自动判定（restore 后照常流转） |

---

*本状态机是 store.ts（frontend/src/store/store.ts）实现的唯一业务依据；所有规则在 store 层强制，UI 仅做展示与调用。*
