# 扎根（Zhagen）个人管理台

> **个人管理台** —— 从「深读」四层输出 + 闪回 + 教出层出发，扩展为覆盖读书、笔记、目标、习惯、复盘的个人管理台：不奖励读了多少，只奖励留下多少。

AI 时代替我们思考，短视频夺走了我们的专注力。"扎根"不是一个读书打卡工具，而是一个把生活变成**认知资产**的本地工具：书要读透，目标要推进，想法要沉淀，习惯要打卡。

## 快速开始

> 架构：前后端分离。前端 `frontend/`（React 18 + Vite + Arco Design，PC 后台管理台形态）→ API → 后端 `server/`（Spring Boot）→ MySQL。

```bash
# ---- 1. 后端（需要 JDK 17 + Maven + MySQL 8，见 server/README.md）----
cd server
mvn spring-boot:run -Dspring-boot.run.arguments="--server.port=3000"   # http://localhost:3000/api
# 前置：设置 DB_PASSWORD 等环境变量 + 执行 db/schema.sql 初始化数据库
# 注意：必须显式指定端口（环境变量 SERVER__PORT 会覆盖默认配置）

# ---- 2. 前端（另一个终端）----
cd frontend
npm install
npm run dev                  # http://localhost:5173 （/api 自动代理到 3000）
```

- 单元测试：`frontend` 下 `npm test`（前端 Vitest）+ `server` 下 `mvn test`（后端 JUnit 7 用例）
- 生产构建：`frontend` 下 `npm run build`（产物 frontend/dist/）+ `server` 下 `mvn package`（可执行 jar）
  - 已做构建优化：路由级 code-split（各管理页独立 chunk）+ vendor 分包（arco / react-vendor 单独缓存），入口 JS 约 26KB、页面级 chunk 2-12KB

## 技术栈

| 项 | 选型 |
|----|------|
| 前端 | **React 18 + Vite + TypeScript（strict）** |
| UI | **Arco Design**（zh-CN，暖纸色主题覆盖） |
| 路由 | react-router 6 Hash 模式（`#/books/:id`） |
| 后端 | **Spring Boot 3 + MyBatis-Plus + Java 17**（`server/`） |
| 数据库 | **MySQL 8**（`db/schema.sql`） |
| 测试 | Vitest（前端）+ JUnit 5（后端） |
| 形态 | **PC 后台管理台**（左侧菜单 + 顶栏 + 表格化管理页） |
| 部署 | 前后端分离：前端静态产物 + Spring Boot 服务 |

完整决策与理由见 [docs/tech-selection.md](docs/tech-selection.md)，API 契约见 [docs/api-design.md](docs/api-design.md)。

## 目录结构

```
deepread/
├── frontend/                前端工程（React 18 + Vite，独立 package.json）
│   ├── index.html           Vite 入口壳（#app 挂载点）
│   ├── package.json         前端依赖与脚本（dev/build/test）
│   ├── vite.config.ts       Vite + Vitest 配置（/api 代理到 3000）
│   ├── tsconfig*.json       前端 TypeScript 配置
│   └── src/
│       ├── main.tsx         入口：挂载 Arco Design + router
│       ├── api/client.ts    API 客户端（fetch 封装 + 错误映射）
│       ├── components/AppLayout.tsx   后台壳：左侧菜单 + 顶栏 + 内容区
│       ├── router/index.tsx Hash 路由 + 菜单元信息（9 路由）
│       ├── store/           前端数据层（API 封装 + 类型）
│       ├── styles/main.css  暖纸色设计令牌 + 后台化组件样式
│       └── views/admin/     管理台视图（概览/书库/笔记/目标/习惯/复盘/系统）
├── server/                  后端工程（Spring Boot + MyBatis-Plus，见 server/README.md）
├── db/schema.sql            MySQL 建表脚本
├── docs/                    设计文档（见下）
└── PRD-Zhagen-v1.md         产品需求文档
```

## 设计文档索引

| 文档 | 内容 |
|------|------|
| [docs/tech-selection.md](docs/tech-selection.md) | 技术选型与架构决策（12 项决策 + 变更记录） |
| [docs/api-design.md](docs/api-design.md) | **RESTful API 契约（前后端对接依据，19 个端点）** |
| [docs/database-design.md](docs/database-design.md) | MySQL 表设计 v2、实体设计、导出导入 |
| [docs/state-machine.md](docs/state-machine.md) | 书籍/层/闪回状态机、3 本上限、读透判定 |
| [docs/test-plan.md](docs/test-plan.md) | 单元测试用例清单 + UI 手工验收清单 |
| [docs/task-breakdown.md](docs/task-breakdown.md) | 开发任务拆解（Day 1-5）与验收标准 |

## 产品核心（摘自 PRD）

- **两段式读透模型**：内化（闪回：3 天复述 → 7 天联系生活 → 15 天准备讲课）+ 外化（教出层：讲给没读过这本书的人）
- **读透 = 四层完成 + 3 次闪回完成 + 教出层完成** → 移入"已读透"，展示毕业证书
- **深读中最多 3 本**（添加 + 进详情双重检查）
- **已完成层只读**（"提交即定格"）

## 当前状态

- [x] 前置准备：技术选型、API 文档、数据库设计、状态机、测试计划（`docs/`）
- [x] 技术栈：React 18 + Vite + TS + Arco Design（前端）/ Spring Boot 3 + MyBatis-Plus + Java 17（后端）
- [x] 后端 API 全部实现（书籍/笔记/目标/习惯/复盘/反思 + 列表检索 + 导入导出，编译通过）
- [x] 前端已转型为 **PC 后台管理台**：概览 / 书库 / 笔记 / 目标 / 习惯 / 复盘 / 系统 7 个管理页，build 成功
- [x] MySQL 8.4 已安装（Windows 服务 MySQL84 运行中），`deepread` 库 12 表已建
- [ ] UI 手工验收——浏览器打开 http://localhost:5173 体验

### 管理台目录

| 菜单 | 路由 | 能力 |
|------|------|------|
| 概览 | `/` | 统计卡（深读书/闪回/目标/沉淀/习惯/卡住点）+ 今日聚焦 + 待办 |
| 书库 | `/books` | 书籍表格：状态/模式/进度/逾期、批量放弃、详情跳转、添加/恢复/删除 |
| 笔记 | `/notes` | 闪念与问题池：类型/状态筛选、搜索、批量毕业、快速捕捉 |
| 目标 | `/goals` | 目标表格 + 详情抽屉（步骤流转 + 三问回顾）、完成/暂停/放弃 |
| 习惯 | `/habits` | 习惯表格 + 90 天打卡记录、打卡/撤销/暂停/恢复/归档 |
| 复盘 | `/reviews` | 每日反思 + 周/月回顾归档与提交 |
| 系统 | `/system` | 健康检查、数据导出/导入、重置 |

### 接口联调记录（2026-08-18，全部通过）

| 场景 | 结果 |
|------|------|
| 添加书籍（中文书名/作者） | ✅ 创建 book + 5 条 layer |
| 进入详情 pending→deep_reading | ✅ warning 正常 |
| 保存草稿/完成 L1（只读定格） | ✅ completed + completedAt |
| 层顺序解锁（L1→L5 教出层） | ✅ L5 四层完成即解锁 |
| 提前提交闪回 | ✅ 409 NOT_DUE |
| 闪回 3/7/15 天到期链 | ✅ 按期提交，第 3 次后 nextDue=null |
| 逾期 7 天+ 不再催促 | ✅ overdueBooks 17 天，dueRecalls 空 |
| 读透判定（五层+3闪回） | ✅ isMastered=True status=mastered |
| 卡住点添加/解决 | ✅ open→resolved |
| 3 本上限（第 4 本深读书） | ✅ 409 LIMIT_REACHED |
| 首页看板聚合 | ✅ focus/dueRecalls/openStuckCount |
| 导出→重置→导入往返 | ✅ 40 条往返一致 |
| 前端 /api 代理 | ✅ 5173→3000 联通 |
