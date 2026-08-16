# 数据库设计（localStorage 数据模型 v1）

> 项目：深读（DeepRead）MVP v1.0
> 依据：`PRD-v2.md` 第七章「数据模型（开发用）」
> 状态：已评审，可进入实现
> 日期：2026

---

## 1. 存储方案总览

- **存储介质**：浏览器 `localStorage`，**单键整体存储**（键名：`deepread:data:v1`）。
- **值结构**：一个 JSON 对象，包含版本号 + 四个实体数组 + 元数据。

```javascript
// localStorage["deepread:data:v1"] = JSON.stringify({
//   schemaVersion: 1,                 // 数据模型版本，用于迁移
//   savedAt: "2026-08-16T10:00:00.000Z", // 最近一次保存时间（UTC）
//   books: [...],       // 书籍
//   layers: [...],      // 层记录（每本书 5 条）
//   recalls: [...],     // 闪回记录
//   stuckPoints: [...]  // 卡住点
// })
```

**为什么单键**：数据总量极小（MVP 百条以内）；整体读写天然支持导出/导入；一次 `JSON.stringify` + `setItem` 原子写入，避免多键半写入不一致。

---

## 2. 实体设计

> 类型约定：`uuid` = 字符串 UUID（`crypto.randomUUID()`）；`iso` = ISO 8601 UTC 字符串（如 `"2026-08-16T10:00:00.000Z"`）。

### 2.1 书籍 books

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | uuid | ✅ | 主键 |
| title | string | ✅ | 书名；非空、trim 后 ≤ 100 字 |
| author | string | ❌ | 作者；选填，空串表示未填 |
| status | enum | ✅ | `pending` 待开始 / `deep_reading` 深读中 / `mastered` 已读透 / `abandoned` 已放弃 |
| currentLayer | int (1-5) | ✅ | 当前所处层（含教出层）；见状态机文档 |
| createdAt | iso | ✅ | 创建时间 |
| updatedAt | iso | ✅ | 最近更新时间（列表排序依据） |
| abandonedReason | string | ❌ | 仅 `abandoned` 时有值；放弃原因（选填） |

**派生字段（不落库，查询时计算）：**
- `deepReadingCount`：`status === 'deep_reading'` 的书籍数量（3 本上限判断用）
- `isMastered`：四层全完成 + 3 次闪回全完成 + 教出层完成 → 由 store 判定并置 `mastered`
- `overdueDays`：闪回逾期天数（用于橙色警告）

### 2.2 层记录 layers（每本书固定 5 条：L1-L4 + L5 教出层）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | uuid | ✅ | 主键 |
| bookId | uuid | ✅ | 外键 → books.id |
| layer | int (1-5) | ✅ | 层号；5 = 教出层 |
| content | string | ✅ | 用户填写内容；草稿/完成时非空 |
| status | enum | ✅ | `not_started` 未开始 / `draft` 草稿 / `completed` 已完成 |
| completedAt | iso | ❌ | 仅 `completed` 时有值 |
| updatedAt | iso | ✅ | 草稿保存/提交时间 |

**约束（唯一性）：** `(bookId, layer)` 唯一 —— 每本书每层只有一条记录。
**创建时机：** 添加书籍时**一次性创建 5 条**（含教出层），避免运行时补建。
**字段限制：** L1 ≤ 200 字；L2-L4 ≤ 800 字；L5 教出层不限字数（仅 UI 层校验，store 存原文）。

### 2.3 闪回记录 recalls

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | uuid | ✅ | 主键 |
| bookId | uuid | ✅ | 外键 → books.id |
| round | int (1-3) | ✅ | 第几次闪回 |
| example | string | ✅ | 用户提交内容（第 3 次为"准备讲的三个要点"） |
| createdAt | iso | ✅ | 提交时间 |
| dueDate | iso | ✅ | 到期日：第 1 次 = L1 完成日 + 3 天；第 2 次 = 第 1 次提交日 + 7 天；第 3 次 = 第 2 次提交日 + 15 天 |
| status | enum | ✅ | `pending` 待完成 / `completed` 已完成 |
| overdue | bool | ✅ | 派生后落库：`now > dueDate + 7天` 时置 `true`（"逾期超过 7 天"） |

**关键设计决策：**
1. **pending 记录不落库**：闪回的"倒计时"是派生状态 —— L1 完成时只算好第 1 次的 `dueDate` 存于层记录？—— **否**。更简单的做法：
   - 书籍对象上不存闪回计时；
   - **第 N 次闪回到期 = 该书已提交 N-1 次闪回，且距离第 N-1 次提交（或 L1 完成）已 ≥ 间隔天数**。
   - 这样**零定时器、零 pending 记录**，"闪回提醒"是纯查询：`count(completed recalls) === 0 && daysSince(L1.completedAt) >= 3` → 第 1 次到期。
2. **每本书最多 3 条 recall**（round 1/2/3 各最多一条，`(bookId, round)` 唯一）。
3. `overdue` 判定：`Date.now() - dueDate > 7 * 24h` 且在未完成时成立；completed 后不再变化。

> ⚠️ 与 PRD 数据结构差异说明：PRD 示例中闪回记录含 `status: "pending" | "overdue"` 且"创建闪回时计算 dueDate"。本设计改为**惰性派生**（提交时才落库），原因是：pending 记录若落库，删除书/恢复书/导入导出都要同步维护伪记录，复杂度高；惰性派生下"闪回链"完全由 `recalls` 已提交记录推导，**数据一致性最强**。对外行为与 PRD 完全一致（3 天/7 天/15 天到期、逾期 7 天不再催促）。

**到期推导公式（store 内实现）：**

```
nextDue(book):
  n = recalls(bookId).length          // 已提交次数 0..3
  if n == 0: base = L1.completedAt
  else:      base = recalls[n-1].createdAt
  interval = [3, 7, 15][n]            // 第1/2/3次间隔
  dueDate = base + interval 天
  status  = (now >= dueDate) ? "到期" : "未到期"
  overdue = (now >= dueDate + 7 天)
```

### 2.4 卡住点 stuckPoints

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | uuid | ✅ | 主键 |
| bookId | uuid | ✅ | 外键 → books.id |
| layer | int (1-5) | ✅ | 发生在第几层；教出层 = 5 |
| location | string | ❌ | "第X章/页"（用户自填，选填） |
| question | string | ✅ | 问题描述（非空） |
| answer | string | ❌ | 解决时填写（选填） |
| status | enum | ✅ | `open` 未解决 / `resolved` 已解决 |
| createdAt | iso | ✅ | 创建时间 |
| resolvedAt | iso | ❌ | 仅 `resolved` 时有值 |

---

## 3. 关系与索引

**ER 关系：**

```
books 1 ──── N layers       (bookId)
books 1 ──── N recalls      (bookId)
books 1 ──── N stuckPoints  (bookId)
```

**索引（MVP 数据量小，不做物理索引；store 内提供查询函数，线性扫描即可）：**
- `byBook(bookId, entity)`：取某本书的 layers / recalls / stuckPoints
- `countByStatus(status)`：深读中数量
- `pendingRecalls(now)`：所有到期且未逾期的闪回（首页辅卡用）
- `overdueBooks(now)`：有逾期闪回的书（橙色警告）

**删除级联（store 内实现）：**
- 软删除（放弃）：仅改 `status = 'abandoned'`，**保留全部关联记录**（恢复时进度不丢）。
- 彻底删除：删除 book + 其全部 layers / recalls / stuckPoints（事务性：一次整体写回）。

---

## 4. 版本迁移策略

- 键名带版本：`deepread:data:v1`。
- 读取时：`JSON.parse` 后校验 `schemaVersion`；若缺失或为旧版 → 执行 `migrate(oldData) → v1`（当前 MVP 只需兼容"PRD 原始四数组裸结构"，自动补齐 `schemaVersion`/`savedAt`、校验字段类型、丢弃非法记录）。
- 导出/导入：导出 = 整个 v1 对象（含 `schemaVersion`）；导入 = 校验 → 迁移 → 整体覆盖写入。
- 损坏兜底：parse 失败或结构校验不过 → 备份原串到 `deepread:data:corrupt-backup`，返回空库并提示用户。

---

## 5. 导入导出格式（P2 设置页）

```javascript
// 导出文件 deepread-backup-YYYYMMDD.json
{
  "schemaVersion": 1,
  "savedAt": "2026-08-16T10:00:00.000Z",
  "books": [ /* 同 2.1 */ ],
  "layers": [ /* 同 2.2 */ ],
  "recalls": [ /* 同 2.3 */ ],
  "stuckPoints": [ /* 同 2.4 */ ]
}
```

**导入校验规则：**
1. JSON 可解析；
2. 四个数组存在且为数组；
3. 逐条校验必填字段类型；非法记录丢弃并在 UI 提示"导入 N 条，忽略 M 条非法数据"；
4. 外键悬空（bookId 不存在）的记录丢弃；
5. 通过后整体覆盖，替代当前库。

---

## 6. 日期与时区处理

| 场景 | 规则 |
|------|------|
| 存储 | 一律 UTC ISO 字符串（`toISOString()`） |
| 展示 | 本地时区格式化（`toLocaleDateString('zh-CN')`），如 "2026年8月19日" |
| 到期判断 | "第 N 次闪回到期" = `now >= dueDate`（本地零点对齐：dueDate 按本地当天 0 点计算，避免"差几分钟没到期"的困惑） |
| 逾期天数 | `Math.floor((now - dueDate) / 86400000)` |
| 测试 | 测试内注入假时钟（store 接受 `now()` 函数参数），避免真实时间依赖 |

---

## 7. 数据规模与配额

- localStorage 配额约 5MB/域名；MVP 估算：每本书 5 条层记录 + 3 条闪回 + 若干卡住点 ≈ 2-5KB；500 本书也远低于配额。
- 不压缩、不加密（本地数据、无敏感信息）。

---

## 8. store.js 公开 API（实现契约）

```javascript
// 初始化
createStore({ storage, now })   // storage: 兼容 localStorage 的对象（测试传内存版）；now: 时钟函数

// 书籍
addBook({ title, author })           // 校验 3 本上限；返回 book 或错误 { code: 'LIMIT_REACHED' }
softDeleteBook(id, reason)           // pending/deep_reading → abandoned
restoreBook(id)                      // abandoned → pending
hardDeleteBook(id)                   // 物理删除 + 级联
enterBookDetail(id)                  // pending → deep_reading（满 3 本时返回警告但可进入，L1 锁定）

// 层
saveLayerDraft(bookId, layer, content)   // not_started → draft
completeLayer(bookId, layer)             // draft → completed（只读定格）；L1 完成触发第 1 次闪回计时
getLayerStatus(bookId, layer)            // 未开始/草稿/已完成/锁定

// 闪回
submitRecall(bookId, example)        // 校验 round 与间隔已到期；追加记录
listDueRecalls(now)                  // 到期未完成 + 未逾期 7 天
listOverdueBooks(now)                // 逾期 7 天以上

// 卡住点
addStuckPoint(bookId, { layer, location, question })
resolveStuckPoint(id, answer)

// 判定
isMastered(bookId)                   // 四层 + 3 闪回 + 教出层 → true（调用方据此置 mastered）

// 导入导出
exportData()                         // 返回完整 v1 对象
importData(obj)                      // 校验 + 迁移 + 覆盖

// 设置
resetAll()                           // 清空全部数据
```

*完整状态流转见 `docs/state-machine.md`，测试用例见 `docs/test-plan.md`。*
