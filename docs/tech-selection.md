# 技术选型与架构决策（Tech Selection / ADR）

> 项目：深读（DeepRead）MVP v1.0
> 依据：`PRD-v2.md`（第十章「技术约束」）+ 2026-08 技术栈升级决策（见 §6 变更记录）
> 状态：已评审，可进入实现
> 日期：2026

---

## 1. 决策总览

| # | 决策项 | 结论 | 理由 |
|---|--------|------|------|
| T1 | 前端框架 | **React 18（函数组件 + Hooks + TS）** | 2026-08 由 Vue 3 迁移（见 §6-7）；组件生态完善、与 TS 契合；数据层保持纯逻辑、视图薄渲染 |
| T2 | 构建工具 | **Vite 6** | 现代标准构建工具，dev 启动快、HMR 即时反馈；生产构建输出纯静态产物 |
| T3 | 语言 | **TypeScript（strict）** | 数据模型复杂（四实体 + 状态机），类型即文档；`tsc` 做类型检查 |
| T4 | 数据存储 | **MySQL 8（后端托管，mysql2 连接池）** | 2026-08 架构变更：引入后端后数据迁移至 MySQL，支持跨设备/多开；表设计见 `db/schema.sql` |
| T5 | 路由 | **react-router 6 + Hash 模式（HashRouter）** | 静态托管无需服务器重写规则；刷新/分享链接可用 |
| T6 | 响应式 | **PC 为主 + 移动端响应式兼容** | 2026-08 决策变更：产品重心调整为桌面端，移动端仅保证可用（见 §6） |
| T7 | UI 组件库 | **Arco Design（React 桌面端库，zh-CN locale）** | 与 PC 为主定位匹配；表单/弹窗/消息组件齐备，主题可覆盖为暖纸色 |
| T8 | 测试框架 | **Vitest（前端）+ node:test（后端 service 单测）** | 前端沿用 Vite 生态；后端零额外依赖测纯逻辑 service |
| T9 | 后端 | **Spring Boot 3 + MyBatis-Plus + Java 17（Maven）** | 用户确认采用标准 Spring 框架；企业级生态、类型安全、事务支持完善 |
| T10 | ID 生成 | **UUID（服务端，IdType.INPUT）** | Java `UUID.randomUUID()`；无碰撞风险 |
| T11 | 日期处理 | **原生 `Date` + ISO 8601 字符串（UTC 存储）** | 仅需"距今 N 天"的计算；统一存 UTC，展示时本地化 |
| T12 | 部署 | **前后端分离部署** | 前端 `vite build` 静态产物 + Node 服务（Vercel/自建）；开发期 Vite proxy 转 API |

---

## 2. 技术栈明细

### 2.1 运行时环境

| 层 | 选型 | 说明 |
|----|------|------|
| 框架 | React 18.3 + react-router 6 | 函数组件 + Hooks |
| UI | Arco Design 2.66 | 全量引入（MVP 规模可接受；后续可按需优化） |
| 构建 | Vite 6 + @vitejs/plugin-react | dev / build / preview |
| 语言 | TypeScript 5.6（strict） | tsc 类型检查 |
| 测试 | Vitest 2 | `npm test` = `vitest run` |
| Node | ≥ 18（本机 24.14.0） | 构建与测试环境 |

### 2.2 目录结构

```
deepread/
├── frontend/               前端工程（React 18 + Vite，独立 package.json）
│   ├── index.html          Vite 入口壳（#app 挂载点）
│   ├── package.json        依赖与脚本（dev/build/test/preview）
│   ├── vite.config.ts      Vite + Vitest 配置（@ 别名）
│   ├── tsconfig.json       项目引用（app + node 两个子配置）
│   └── src/
│       ├── main.tsx         应用入口：挂载 Arco Design(zh-CN) + router
│       ├── App.tsx          根组件：AppLayout + Routes
│       ├── components/
│       │   └── AppLayout.tsx   布局：PC 侧边栏 + 移动底部导航（响应式）
│       ├── router/
│       │   └── index.tsx    Hash 路由表（5 个路由 + 兜底重定向）
│       ├── store/          数据层（纯逻辑，可单测）
│       │   ├── types.ts    实体类型 + 常量 + DBShape + Store 接口
│       │   ├── store.ts    createStore 实现（业务规则唯一出口）
│       │   └── store.test.ts   Vitest 冒烟测试（业务用例后续补齐）
│       ├── styles/
│       │   └── main.css    暖纸色设计令牌 + Arco Design 主题覆盖
│       └── views/          五个页面视图
│           ├── HomeView.tsx    首页看板
│           ├── BooksView.tsx   书库（四 Tab）
│           ├── BookAddView.tsx 添加书籍
│           ├── BookDetailView.tsx  书籍详情（五层+闪回+卡住点+成果页）
│           └── SettingsView.tsx    设置
├── server/                 后端工程（Spring Boot + MyBatis-Plus，见 server/README.md）
├── db/schema.sql           MySQL 建表脚本
├── docs/                   设计文档（本目录）
├── PRD-v2.md               产品需求文档
└── README.md
```

### 2.3 模块依赖方向（单向，禁止反向）

```
main.tsx → App.tsx → AppLayout.tsx（壳）
        → router/index.tsx（路由表）
              └─ views/*.tsx（读 store → 渲染 → 事件调 store → 重渲染）
                    └─ store/store.ts（纯数据层：业务规则唯一出口）
```

**核心原则：**
- `store/store.ts` **不引用任何 DOM / window / document**（存储与时钟参数注入），可在 Vitest(Node) 与浏览器双端运行；
- 所有业务规则（状态流转、3 本上限、闪回日期计算、读透判定）**只写在 store.ts**，视图层不重复实现；
- 视图层只做"读 store → 渲染 → 事件回调里调 store 方法 → 重渲染"；store 实例由各视图组件内 `createStore()` 创建并直接调用。

---

## 3. 关键选型理由详述

### 3.1 为什么 React 18 + Vite + TS（T1-T3）

- 2026-08 由 Vue 3 迁移至 React（用户指定，见 §6 变更记录）；原选型逻辑保留如下：
- React 函数组件 + Hooks 与"数据层纯逻辑 + 视图薄渲染"的架构契合：组件内直接调用 store 方法，state 承载视图状态；
- Vite 提供 dev 服务器与生产构建，解决原方案"本地需手起静态服务器"的痛点（`npm run dev`）；
- TypeScript strict + tsc 在编译期兜住数据模型与状态机的类型错误。

### 3.2 为什么 Arco Design（T7）

- 桌面端组件库，与 PC 为主定位匹配（2026-08 由 Element Plus 迁移，用户指定）；
- 覆盖了 MVP 高频交互：表单、Tabs、弹窗（Modal）、消息（Message）、空状态（Empty）、警告（Alert）；
- 主题可用 CSS 变量覆盖为暖纸色（见 main.css `:root` 中 `--arcoblue-*` 覆盖）；
- 移动端兼容时其栅格/响应式类名仍可用。

### 3.3 为什么 localStorage 单键（T4）

- 数据规模小：MVP 无账号、无云同步，总量远低于 5MB 配额；
- 单键（`deepread:data:v1`）整体读写 → 导出/导入天然就是"读整个对象 / 写整个对象"；
- 原子性：一次 `JSON.stringify` 写入，避免多键写入中途崩溃导致不一致；
- 键名带版本号，未来结构变更可迁移。

### 3.4 为什么 Hash 路由（T5）

- 静态托管对 `history` 路由需要重写规则，Hash 路由完全不需要；
- `#/books/xxx` 刷新、复制链接、分享均可直接到达；
- react-router 的 `HashRouter` 一行启用。

### 3.5 为什么 Vitest（T8）

- 与 Vite 同生态、零额外配置（vite.config.ts 内 `test` 字段）；
- `environment: 'node'` 直接测试纯逻辑 store，无需 jsdom；
- API 与 jest 接近（describe/it/expect），上手成本低。

### 3.6 测试策略（详见 docs/test-plan.md）

- **只测 `frontend/src/store/store.ts`**（纯逻辑：状态流转 / 闪回计时 / 3 本上限 / 读透判定 / 导入导出校验）；
- UI 层不写自动化测试（MVP 范围），靠 PRD 文案规范 + 手工验收清单兜底；
- 测试中用**内存假 localStorage**（`Map` 实现）+ **假时钟**（`now` 注入），保证可重复、无副作用。

---

## 4. 明确不选型（Anti-choices）

| 技术 | 为什么不选 |
|------|-----------|
| 原生 JS 零依赖方案 | 已被技术栈升级决策取代（§6-1） |
| React / Svelte | 用户确认选择 Vue 3；中文生态与模板语法更贴合本产品 |
| Pinia / Vuex | MVP 状态简单（单 store 实例 + 视图直读），引入状态库是过度设计；若后续复杂化再引入 |
| unplugin 按需引入 Element Plus | MVP 全量引入足够（产物 ~800KB gzip 前），按需优化留给后续 |
| dayjs / date-fns | 只需"+N 天"与"相差几天"，原生 Date 足够 |
| indexedDB | 数据量远小于配额，localStorage 更简单 |
| PWA / Service Worker | 超 MVP 范围 |
| 后端 / 账号系统 | PRD 明确 MVP 不做 |
| 移动端组件库（Vant） | 已按 PC 为主决策改为 Element Plus（§6-2） |

---

## 5. 技术风险与对策

| 风险 | 等级 | 对策 |
|------|------|------|
| localStorage 被用户清除/隐私模式 | 低 | 导出 JSON 功能（P2）作备份；数据丢失可接受（本地工具定位） |
| 时区导致闪回日期错一天 | 中 | 统一存 UTC ISO 字符串；"到期判断"用本地零点对齐（详见数据库设计） |
| 单键 JSON 损坏（半写入/手动改坏） | 低 | 读取时 try/catch + 结构校验；损坏则提示并可重置（设置页） |
| Element Plus 全量引入导致包体偏大 | 低 | 首屏可接受；后续用 unplugin-vue-components 按需引入优化 |
| vue-tsc 严格类型拖慢开发 | 低 | 类型集中在 store/types.ts，视图层类型薄；strict 收益大于成本 |

---

## 6. 变更记录（相对初版技术选型）

| # | 日期 | 变更 | 原因 | 影响 |
|---|------|------|------|------|
| 1 | 2026-08 | 原生 JS 零依赖 → **Vue 3 + Vite + TS** | 用户确认升级技术栈；开发效率与类型安全 | 目录结构、脚本、测试框架全部更新 |
| 2 | 2026-08 | 移动端优先 → **PC 为主 + 响应式兼容** | 用户确认产品重心为桌面端 | 布局改为侧边栏 + 内容区；断点反转（见 §7） |
| 3 | 2026-08 | 无组件库 / Vant → **Element Plus** | PC 为主定位匹配桌面端组件库 | main.ts 挂载 Element Plus(zh-cn)；主题覆盖暖纸色 |
| 4 | 2026-08 | node --test → **Vitest** | 随 Vite 生态统一 | 测试文件迁移为 frontend/src/store/store.test.ts |
| 5 | 2026-08 | **纯前端 localStorage → 前后端分离（Node.js + Express + TS + MySQL）** | 用户确认引入后端与数据库 | 新增 `server/` 工程与 `db/schema.sql`；前端 store 层改为 API 客户端；业务规则移至后端 service 层；API 契约见 `docs/api-design.md` |
| 6 | 2026-08 | **后端 Node.js/Express/TS → Spring Boot 3 + MyBatis-Plus + Java 17** | 用户确认改用标准 Spring 技术栈 | `server/` 重建为 Maven 工程；API 契约与数据库设计不变（语言无关）；前端零改动 |
| 7 | 2026-08 | **Vue 3 + Element Plus → React 18 + Arco Design** | 用户指定前端改用 React 技术栈与 Arco Design 组件库 | 前端全部视图重写为 React 组件（TSX）；路由换 react-router 6；store/api 纯逻辑层零改动；后端零改动 |

> 相应同步修订：`PRD-v2.md` 第十章（见该文件「技术约束修订记录」）、`docs/database-design.md`（仅实现载体变化，模型不变）、`docs/test-plan.md`（运行方式）、`docs/task-breakdown.md`（文件路径）。

---

## 7. 布局策略（PC 为主）

| 断点 | 布局 |
|------|------|
| ≥ 768px（PC/平板横屏） | 左侧固定侧边栏（品牌 + 导航 + 版本注脚）+ 右侧主内容区（max-width 1100px） |
| < 768px（手机） | 隐藏侧边栏；顶部品牌 + 底部固定导航（Arco 按钮式） |

实现：`frontend/src/components/AppLayout.tsx`（CSS 断点切换，无额外依赖）。

---

*本文档锁定技术选型，作为实现阶段的唯一技术依据。与 PRD 冲突时，以 PRD 产品语义为准，技术细节以本文档为准。*
