# API 设计文档（RESTful，前后端对接契约）

> 项目：深读（DeepRead）MVP v1.0
> 架构：前后端分离 —— 前端 React 18（Vite + Arco Design）调用本 API，后端 Spring Boot 3 + MyBatis-Plus（Java 17），数据库 MySQL
> 状态：v1，可进入实现
> 日期：2026

---

## 1. 总览

| 项 | 约定 |
|----|------|
| Base URL | 开发：`http://localhost:3000/api`；生产：按部署域名 |
| 数据格式 | JSON（`Content-Type: application/json`） |
| 时间格式 | ISO 8601 UTC 字符串（`"2026-08-16T10:00:00.000Z"`） |
| ID | 服务端生成 UUID（`crypto.randomUUID()`），字符串 |
| 认证 | **MVP 无认证**（单用户本地部署）；预留 `X-Device-Id` 头为多设备扩展留口子（本期不启用） |
| 错误格式 | `{ "error": { "code": "LIMIT_REACHED", "message": "人类可读文案" } }` |
| 成功格式 | 单资源：直接返回资源对象；列表：`{ "items": [...] }`（或直接数组，见各端点） |

**业务规则唯一实现位置：后端 service 层。** 前端只做展示与调用，不重复实现状态机（3 本上限 / 闪回到期 / 读透判定等均在服务端校验与计算）。

---

## 2. 数据实体（与数据库表一一对应）

详见 `docs/database-design.md` 与 `db/schema.sql`。API 返回的 JSON 字段与表列名一致（snake_case 表列 → camelCase JSON，由后端映射）。

| 实体 | 关键字段（camelCase） |
|------|----------------------|
| Book | id, title, author, status, currentLayer, createdAt, updatedAt, abandonedReason |
| Layer | id, bookId, layer(1-5), content, status(not_started/draft/completed), completedAt, updatedAt |
| Recall | id, bookId, round(1-3), example, createdAt, dueDate, status, overdue |
| StuckPoint | id, bookId, layer, location, question, answer, status(open/resolved), createdAt, resolvedAt |

**派生数据（服务端计算，不落库）：**
- 闪回到期状态：`pending/completed/overdue` 由已提交 recalls + 间隔推导
- 书籍逾期天数 `overdueDays`
- 读透判定 `isMastered`

---

## 3. 端点清单

| 方法 | 路径 | 说明 | 页面 |
|------|------|------|------|
| GET | /api/books | 书籍列表（可按 status 过滤） | 书库 |
| POST | /api/books | 添加书籍（3 本上限校验） | 添加页 |
| GET | /api/books/:id | 书籍详情（含 layers/recalls/stuckPoints/派生状态） | 详情页 |
| DELETE | /api/books/:id | 彻底删除（级联） | 书库/详情 |
| POST | /api/books/:id/abandon | 放弃（软删除，可选原因） | 书库 |
| POST | /api/books/:id/restore | 恢复（abandoned→pending） | 书库 |
| POST | /api/books/:id/enter | 进入详情（pending→deep_reading，满 3 本警告） | 详情页 |
| PUT | /api/books/:id/layers/:layer | 保存草稿 / 提交完成层 | 详情页 |
| GET | /api/books/:id/recalls | 该书闪回记录 + 下次到期派生状态 | 详情页 |
| POST | /api/books/:id/recalls | 提交闪回（间隔校验） | 详情页 |
| GET | /api/recalls/due | 所有到期且未逾期 7 天的闪回（首页辅卡） | 首页 |
| GET | /api/books/overdue | 有逾期闪回的书（橙色警告） | 首页/书库 |
| GET | /api/dashboard | 首页看板聚合数据（今日聚焦 + 辅卡，一次请求） | 首页 |
| POST | /api/books/:id/stuck-points | 添加卡住点（layer 可=5 教出层） | 详情页 |
| PATCH | /api/stuck-points/:id | 解决卡住点（answer 选填） | 详情页 |
| GET | /api/export | 导出全部数据 JSON（备份） | 设置 |
| POST | /api/import | 导入 JSON（校验 + 覆盖） | 设置 |
| POST | /api/reset | 重置全部数据 | 设置 |

---

## 4. 端点详述

### 4.1 GET /api/books —— 书籍列表

**Query：** `?status=pending|deep_reading|mastered|abandoned`（可选；缺省返回全部）

**200 响应：**
```json
{
  "items": [
    {
      "id": "uuid",
      "title": "刻意练习",
      "author": "安德斯·埃里克森",
      "status": "deep_reading",
      "currentLayer": 2,
      "overdueDays": 0,
      "createdAt": "2026-08-16T10:00:00.000Z",
      "updatedAt": "2026-08-16T11:00:00.000Z",
      "abandonedReason": ""
    }
  ]
}
```
- 排序：`deep_reading` 按 `updatedAt` 倒序（首页/书库默认）；`overdueDays > 0` 的书前端显示橙色警告。
- `overdueDays` 仅对 `deep_reading` 计算（闪回逾期）。

### 4.2 POST /api/books —— 添加书籍

**Body：** `{ "title": "刻意练习", "author": "安德斯·埃里克森" }`（title 必填非空，author 选填）

**201 响应：** 创建的 Book（含 5 条 layer 已建，见 4.3 结构）

**错误：**
| code | 场景 |
|------|------|
| TITLE_REQUIRED | title 为空/纯空格 |
| LIMIT_REACHED | 深读中已达 3 本（"深耕一本书再开启下一本吧，你已同时深读3本"） |

### 4.3 GET /api/books/:id —— 书籍详情（聚合）

**200 响应：**
```json
{
  "book": { "id": "uuid", "title": "...", "author": "...", "status": "deep_reading",
            "currentLayer": 2, "overdueDays": 0, "isMastered": false,
            "createdAt": "...", "updatedAt": "...", "abandonedReason": "" },
  "layers": [
    { "id": "uuid", "bookId": "uuid", "layer": 1, "content": "...", "status": "completed",
      "completedAt": "...", "updatedAt": "...", "unlockable": true, "readonly": true },
    { "layer": 2, "status": "draft", "unlockable": true, "readonly": false },
    { "layer": 3, "status": "not_started", "unlockable": false, "readonly": false }
  ],
  "recalls": {
    "completed": [ { "id": "uuid", "round": 1, "example": "...", "createdAt": "...", "dueDate": "..." } ],
    "nextDue": { "round": 2, "dueDate": "2026-08-26T00:00:00.000Z",
                 "status": "pending", "overdue": false, "overdueDays": 0 }
  },
  "stuckPoints": [
    { "id": "uuid", "layer": 2, "location": "第3章", "question": "...", "answer": "",
      "status": "open", "createdAt": "...", "resolvedAt": "" }
  ]
}
```
- `layers[].unlockable`：该层当前是否可写（前置层已完成 + 书未 mastered/abandoned + L1 未被 3 本上限锁定）
- `layers[].readonly`：status === 'completed'
- `recalls.nextDue.status`：pending（未到期）/ due（已到期未提交）/ overdue（逾期 7 天+）；`null` 表示 3 次全完成
- 若 `book.status === 'mastered'`，前端据此渲染"毕业证书"（数据同此响应）

**404：** `NOT_FOUND`

### 4.4 DELETE /api/books/:id —— 彻底删除

**204 无内容。** 级联删除 layers/recalls/stuckPoints。**404：** NOT_FOUND

### 4.5 POST /api/books/:id/abandon —— 放弃（软删除）

**Body：** `{ "reason": "没时间读" }`（选填，可空）

**200：** 更新后的 Book（status='abandoned', abandonedReason=reason）
**错误：** 已 abandoned → `ALREADY_ABANDONED`

### 4.6 POST /api/books/:id/restore —— 恢复

**200：** 更新后的 Book（status='pending'，层/闪回/卡住点进度原样保留）
**404：** NOT_FOUND

### 4.7 POST /api/books/:id/enter —— 进入详情

**200：**
```json
{ "book": { "...": "status=deep_reading" },
  "warning": null }
```
`warning`：满 3 本时 `"LIMIT"`（前端显示横幅"请先完成一本再进行下一本"，L1 锁定）

### 4.8 PUT /api/books/:id/layers/:layer —— 保存草稿 / 完成层

**Body：** `{ "content": "用户输入", "action": "save|complete" }`
- `save`：保存草稿（not_started→draft），不改变层进度
- `complete`：提交并完成（draft→completed，记 completedAt；L1 完成触发第 1 次闪回计时）

**200：** 更新后的 Layer + `book`（currentLayer 可能推进）
**错误：**
| code | 场景 |
|------|------|
| LOCKED | 前置层未完成 / 书已 abandoned / mastered |
| READONLY | 该层已 completed（"提交即定格"） |
| CONTENT_REQUIRED | content 为空且 action=complete |

### 4.9 GET /api/books/:id/recalls —— 闪回记录

**200：** 同 4.3 中 `recalls` 对象

### 4.10 POST /api/books/:id/recalls —— 提交闪回

**Body：** `{ "example": "我结合生活的例子……" }`

**201：** 创建的 Recall
**错误：**
| code | 场景 |
|------|------|
| NOT_DUE | 对应轮次未到期（提前提交） |
| EXAMPLE_REQUIRED | example 为空 |
| ALREADY_MASTERED | 书已读透 |
| ALL_RECALLS_DONE | 3 次已完成 |

### 4.11 GET /api/recalls/due —— 到期闪回（首页辅卡）

**200：**
```json
{ "items": [
  { "bookId": "uuid", "bookTitle": "刻意练习", "round": 2,
    "dueDate": "...", "overdueDays": 0 }
] }
```
仅含"到期且未逾期 7 天"的闪回（逾期 7 天+ 不再催促，转 4.12 橙色警告）。

### 4.12 GET /api/books/overdue —— 逾期书

**200：**
```json
{ "items": [
  { "bookId": "uuid", "bookTitle": "刻意练习", "round": 2, "overdueDays": 12 }
] }
```

### 4.13 GET /api/dashboard —— 首页看板聚合（一次请求）

**200：**
```json
{
  "focus": {
    "type": "recall_due | continue_reading | start_reading | empty",
    "book": { "id": "uuid", "title": "刻意练习", "status": "deep_reading",
              "currentLayer": 2, "layerProgress": "第2层", "overdueDays": 0 },
    "action": "review | continue | start",
    "recall": { "round": 2, "dueDate": "..." } | null
  },
  "dueRecalls": [ /* 同 4.11 items，可为空 */ ],
  "openStuckCount": 3
}
```
优先级（服务端实现）：recall_due > 深读中第一本(updatedAt 倒序) > 待开始第一本 > empty。

### 4.14 POST /api/books/:id/stuck-points —— 添加卡住点

**Body：** `{ "layer": 2, "location": "第3章", "question": "为什么作者这么说？" }`
（layer 必填 1-5；location 选填；question 必填）

**201：** StuckPoint
**错误：** QUESTION_REQUIRED

### 4.15 PATCH /api/stuck-points/:id —— 解决卡住点

**Body：** `{ "answer": "因为……" }`（选填）

**200：** 更新后的 StuckPoint（status='resolved', resolvedAt）

### 4.16 GET /api/export —— 导出全部数据

**200：**
```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-08-16T10:00:00.000Z",
  "books": [ ... ], "layers": [ ... ], "recalls": [ ... ], "stuckPoints": [ ... ]
}
```
前端保存为 `deepread-backup-YYYYMMDD.json` 文件下载。

### 4.17 POST /api/import —— 导入数据

**Body：** 4.16 格式的 JSON 对象（前端上传文件内容）

**200：** `{ "imported": 42, "ignored": 3, "message": "导入 42 条，忽略 3 条非法数据" }`
- 校验：四数组存在；逐条字段类型；外键悬空丢弃；schemaVersion 迁移
- 覆盖式导入（替换当前库）

**400：** INVALID_JSON（不可解析 / 结构非法）

### 4.18 POST /api/reset —— 重置全部数据

**204 无内容。** 清空四张表。

---

## 5. 通用错误码

| code | HTTP | 说明 |
|------|------|------|
| TITLE_REQUIRED | 400 | 书名缺失 |
| CONTENT_REQUIRED | 400 | 内容缺失 |
| EXAMPLE_REQUIRED | 400 | 闪回内容缺失 |
| QUESTION_REQUIRED | 400 | 卡住点问题缺失 |
| LIMIT_REACHED | 409 | 深读中达 3 本上限 |
| NOT_FOUND | 404 | 资源不存在 |
| LOCKED | 409 | 层未解锁 / 书状态不允许 |
| READONLY | 409 | 已完成层只读 |
| NOT_DUE | 409 | 闪回未到期 |
| ALREADY_MASTERED | 409 | 书已读透 |
| ALREADY_ABANDONED | 409 | 书已放弃 |
| ALL_RECALLS_DONE | 409 | 3 次闪回已全完成 |
| INVALID_JSON | 400 | 导入数据非法 |
| INTERNAL | 500 | 服务端异常 |

---

## 6. 前端接入约定

- 前端在 `frontend/src/api/client.ts` 封装 fetch（baseURL 由 `import.meta.env.VITE_API_BASE` 提供，默认 `/api` 走 Vite proxy → `http://localhost:3000`）；
- 业务错误：后端返回非 2xx 时前端解析 `error.code`，映射 PRD 文案（见 PRD 9.1）；
- **前端不再实现任何业务规则**（3 本上限、闪回到期等全部依赖后端响应/派生字段）；
- 路由、视图结构不变（React 工程，react-router 6 Hash 模式）。

---

## 7. 变更记录

| # | 日期 | 变更 |
|---|------|------|
| 1 | 2026-08 | 初版：由"纯前端 localStorage"架构变更为"前后端分离 + MySQL"（用户确认 Node+Express+TS / MySQL） |

*本契约是前后端并行开发的唯一对接依据；任何字段/状态变更需同步更新本文档与 db/schema.sql。*
