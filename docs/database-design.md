# 数据库设计（MySQL v1）

> 项目：深读（DeepRead）MVP v1.0
> 依据：`PRD-v2.md` 第七章「数据模型（开发用）」+ `docs/api-design.md`
> 状态：已评审，可进入实现
> 日期：2026（v2：由 localStorage 变更为 MySQL，见 §9 变更记录）

---

## 1. 存储方案总览

| 项 | 约定 |
|----|------|
| 数据库 | MySQL 8.x（utf8mb4 / utf8mb4_unicode_ci，InnoDB） |
| 库名 | `deepread` |
| 连接 | 后端 `mysql2` 连接池（配置见 `server/.env`） |
| 建表脚本 | `db/schema.sql`（幂等，可重复执行） |
| 时区 | 所有 `DATETIME(3)` 存 **UTC**；展示由前端本地化 |
| 迁移 | MVP 采用"schema.sql 直接建表 + 应用层兼容"策略（无 ORM，无迁移框架） |

**表清单（4 张，与 API 实体一一对应）：**

```
books ─┬─ 1:N ─ layers        (book_id, 每本书 5 条)
       ├─ 1:N ─ recalls       (book_id, 每本书最多 3 条)
       └─ 1:N ─ stuck_points  (book_id)
```

---

## 2. 表设计

### 2.1 books —— 书籍

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | CHAR(36) | PK | UUID（服务端 crypto.randomUUID） |
| title | VARCHAR(100) | NOT NULL | 书名 |
| author | VARCHAR(50) | NOT NULL DEFAULT '' | 作者（选填，空串表示未填） |
| status | ENUM('pending','deep_reading','mastered','abandoned') | NOT NULL DEFAULT 'pending' | 状态 |
| current_layer | TINYINT | NOT NULL DEFAULT 1 | 当前层 1-5（5=教出层） |
| abandoned_reason | VARCHAR(255) | NOT NULL DEFAULT '' | 放弃原因（仅 abandoned） |
| created_at | DATETIME(3) | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | 创建时间（UTC） |
| updated_at | DATETIME(3) | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) | 最近更新 |

**索引：** `idx_books_status(status)`、`idx_books_updated(updated_at)`

**派生字段（服务端计算，不落库）：** `overdueDays`（闪回逾期天数）、`isMastered`

### 2.2 layers —— 层记录（每本书固定 5 条）

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | CHAR(36) | PK | UUID |
| book_id | CHAR(36) | NOT NULL, FK→books.id ON DELETE CASCADE | 外键 |
| layer | TINYINT | NOT NULL | 层号 1-5（5=教出层） |
| content | TEXT | NULL | 用户填写内容 |
| status | ENUM('not_started','draft','completed') | NOT NULL DEFAULT 'not_started' | 状态 |
| completed_at | DATETIME(3) | NULL | 仅 completed 时有值 |
| updated_at | DATETIME(3) | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) | 草稿/提交时间 |

**约束：** `UNIQUE (book_id, layer)` —— 每本书每层一条
**创建时机：** 添加书籍时事务内一次性插入 5 条（含教出层）
**长度限制：** L1 ≤ 200 字、L2-L4 ≤ 800 字（后端校验）；L5 不限

### 2.3 recalls —— 闪回记录（仅提交时落库）

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | CHAR(36) | PK | UUID |
| book_id | CHAR(36) | NOT NULL, FK→books.id ON DELETE CASCADE | 外键 |
| round | TINYINT | NOT NULL | 第几次闪回 1-3 |
| example | TEXT | NOT NULL | 用户内容（第 3 次=准备讲的三个要点） |
| due_date | DATETIME(3) | NOT NULL | 到期日（创建时计算） |
| created_at | DATETIME(3) | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | 提交时间 |

**约束：** `UNIQUE (book_id, round)` —— 每本书每轮最多一条

**惰性派生设计（沿用初版决策）：**
- **pending 记录不落库**。"第 N 次闪回到期" = 该书已提交 N-1 次 + 距上次提交（或 L1 完成）≥ 间隔天数；
- 服务端查询时推导：`nextDue(book)` 见 `docs/state-machine.md` §3；
- `overdue`（逾期 7 天+）为派生状态，查询时计算，不落库。

### 2.4 stuck_points —— 卡住点

| 列 | 类型 | 约束 | 说明 |
|----|------|------|------|
| id | CHAR(36) | PK | UUID |
| book_id | CHAR(36) | NOT NULL, FK→books.id ON DELETE CASCADE | 外键 |
| layer | TINYINT | NOT NULL | 发生层（教出层=5） |
| location | VARCHAR(100) | NOT NULL DEFAULT '' | "第X章/页"（选填） |
| question | TEXT | NOT NULL | 问题描述 |
| answer | TEXT | NULL | 解决时填写（选填） |
| status | ENUM('open','resolved') | NOT NULL DEFAULT 'open' | 状态 |
| created_at | DATETIME(3) | NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | 创建时间 |
| resolved_at | DATETIME(3) | NULL | 仅 resolved |

---

## 3. 关系与完整性

- 外键全部 `ON DELETE CASCADE`：彻底删除书籍时，其 layers/recalls/stuck_points 自动级联删除；
- 软删除（abandon）**不删行**：仅改 `status`，进度完整保留，恢复即回 `pending`；
- 事务性：添加书籍 = 插入 book + 5 条 layer 一个事务；提交闪回 = 校验到期 + 插入 recall 一个事务。

---

## 4. 业务规则落点（服务端）

| 规则 | 实现位置 |
|------|----------|
| 3 本上限（添加 + 进详情双重检查） | POST /api/books、POST /api/books/:id/enter |
| 层顺序解锁 / 只读定格 | PUT /api/books/:id/layers/:layer |
| 闪回间隔 3/7/15 天、到期/逾期派生 | GET/POST recalls 相关端点 |
| 读透判定（四层+3闪回+教出层） | 服务端 `isMastered()`，任意写操作后检查并置 mastered |
| 首页看板三级优先级 | GET /api/dashboard |

---

## 5. 导出/导入（设置页）

- 导出：`GET /api/export` → `{ schemaVersion, exportedAt, books, layers, recalls, stuckPoints }`（四表全量）；
- 导入：`POST /api/import` → 校验四数组、字段类型、外键悬空（丢弃）、schemaVersion 迁移 → **事务内清空四表 + 全量插入**；
- 返回 `{ imported, ignored, message }`。

---

## 6. 日期与时区处理

| 场景 | 规则 |
|------|------|
| 存储 | DATETIME(3) 存 UTC（后端 `new Date().toISOString()` 前先转 UTC；连接串 `timezone: 'Z'`） |
| 展示 | 前端 `toLocaleDateString('zh-CN')` 本地化 |
| 到期判断 | 服务端按"本地零点对齐"计算 due_date（与初版设计一致） |
| 测试 | 后端 service 注入 `now()` 时钟，可测假时间 |

---

## 7. 数据规模

- MySQL 无配额担忧；MVP 规模（数百书 × 5 层 + 3 闪回）远低于容量上限；
- 不做分表/缓存（MVP）。

---

## 8. 后端数据访问层（实现契约）

```
server/src/
├── db.ts           mysql2 连接池（createPool）+ 查询封装
├── types.ts        与前端共享的实体类型（camelCase）
├── mappers.ts      行(snake_case) ⇄ 对象(camelCase) 映射
├── services/       bookService / layerService / recallService /
│                   stuckPointService / dashboardService（业务规则唯一出口）
└── routes/         各资源路由（薄控制器：解析请求 → 调 service → 响应）
```

---

## 9. 变更记录

| # | 日期 | 变更 |
|---|------|------|
| 1 | 2026-08 | 初版：localStorage 单键存储设计 |
| 2 | 2026-08 | **存储介质变更为 MySQL 8**（用户确认 Node+Express+TS / MySQL）；实体与业务规则不变；新增 `db/schema.sql`；导出/导入改为服务端 API |

*表结构变更需同步更新 `db/schema.sql` 与 `docs/api-design.md`。*
