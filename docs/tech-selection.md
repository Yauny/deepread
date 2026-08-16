# 技术选型与架构决策（Tech Selection / ADR）

> 项目：深读（DeepRead）MVP v1.0
> 依据：`PRD-v2.md`（第十章「技术约束」已锁定大部分决策）
> 状态：已评审，可进入实现
> 日期：2026

---

## 1. 决策总览

| # | 决策项 | 结论 | 理由 |
|---|--------|------|------|
| T1 | 前端框架 | **原生 JS（零依赖）** | PRD 已与用户确认；MVP 规模小（5 页面），无框架可减少心智负担 |
| T2 | 构建工具 | **无构建步骤** | 零依赖约束；纯静态部署，浏览器直接加载 |
| T3 | 模块化方案 | **原生 ES Modules（`<script type="module">`）** | 无需构建即可在浏览器按文件加载；现代浏览器（近 5 年）全部支持；Node ≥18 可直接测试同构模块 |
| T4 | 数据存储 | **localStorage 单键存储** | 数据量小（MVP 用户每周 2-3 次，书籍/层记录数量级为百），单键可整体原子读写、便于导出/导入 |
| T5 | 路由 | **Hash 路由（`#/books/:id`）** | 静态托管无需服务器重写规则；刷新/分享链接可用 |
| T6 | 响应式 | **移动优先（CSS 断点增强）** | PRD 明确移动端优先、桌面兼容 |
| T7 | 测试框架 | **Node 内置 `node --test`（node:test）** | 零依赖约束下唯一合理选择；Node ≥18 原生支持；与 `test/store.test.mjs` 兼容 |
| T8 | ID 生成 | **`crypto.randomUUID()`** | 浏览器与 Node 均原生支持；无碰撞风险；无需自研 |
| T9 | 日期处理 | **原生 `Date` + ISO 8601 字符串（UTC 存储）** | 仅需"距今 N 天"的计算，无需引入 dayjs；避免时区坑：统一存 UTC，展示时本地化 |
| T10 | 部署 | **纯静态：GitHub Pages / Vercel / Netlify 均可** | 无服务器、无 API，任意静态托管 |

---

## 2. 技术栈明细

### 2.1 运行时环境

| 层 | 选型 | 说明 |
|----|------|------|
| 语言 | ES2020+ | 模板字符串、可选链、空值合并、解构，均被现代浏览器支持 |
| 浏览器 | 原生 ES Modules | 不兼容 IE（无需支持）；移动端现代浏览器均可 |
| Node（仅测试用） | ≥ 18（本机 24.14.0） | `node --test` 运行单元测试，不参与运行时 |

### 2.2 目录结构（按 PRD 第八章扩展）

```
deepread/
├── index.html              入口壳（顶部栏 + 底部导航 + #app 挂载点）
├── css/
│   └── style.css           移动优先样式（暖纸色阅读风）
├── js/
│   ├── store.js            数据层：localStorage + 全部业务规则（纯逻辑，可单测）
│   ├── ui.js               工具：toast / 弹窗 / HTML 转义 / 日期格式化
│   ├── router.js           Hash 路由
│   ├── views/
│   │   ├── home.js         首页看板
│   │   ├── books.js        书库
│   │   ├── bookAdd.js      添加书籍
│   │   ├── bookDetail.js   书籍详情（五层 + 闪回 + 卡住点 + 成果页）
│   │   └── settings.js     设置
│   └── app.js              启动入口
├── test/
│   └── store.test.mjs      Node 单元测试（验证业务逻辑）
├── docs/                   本文档所在：技术选型 / 数据库设计 / 状态机 / 测试计划 / 任务拆解
└── package.json            仅声明 test 脚本（无任何依赖）
```

### 2.3 模块依赖方向（单向，禁止反向）

```
index.html
   └─ js/app.js（启动入口：初始化 store、注册路由、渲染）
        ├─ js/router.js（监听 hashchange，分发到 view）
        │    └─ js/views/*.js（渲染函数：读 store → 输出 HTML → 绑定事件）
        │         └─ js/ui.js（DOM 工具：toast/弹窗/转义/日期）
        └─ js/store.js（纯数据层：读改写 localStorage，业务规则唯一出口）
```

**核心原则：**
- `store.js` **不引用任何 DOM / window / document**，保证可在 Node 中直接 `import` 做单测；
- 所有业务规则（状态流转、3 本上限、闪回日期计算、读透判定）**只写在 store.js**，视图层不重复实现；
- 视图层只做"读 store → 渲染 → 事件回调里调 store 方法 → 重渲染"。

---

## 3. 关键选型理由详述

### 3.1 为什么 ES Modules 而非全局脚本（T3）

- PRD 的原始文件结构是全局脚本风格，但 ES Modules 零成本满足"无构建"：
  - `<script type="module" src="js/app.js">` 一个入口即可，模块间 `import/export` 按需加载；
  - `store.js` 同时被浏览器（模块）与 Node（`node --test` 直接 `import`）复用，**同一份代码双端测试**；
  - 避免了全局命名空间污染与脚本加载顺序依赖（这是全局脚本最脆弱的点）。
- 代价：需要静态服务器（`npx serve` 或 VSCode Live Server）本地预览，**不能用 `file://` 直接双击打开**。这对开发期可接受，且部署时本来就需要静态托管。

### 3.2 为什么 localStorage 单键（T4）

- 数据规模小：MVP 无账号、无云同步，数据是"用户自己的设备上的几本书"，总量远低于 5MB 配额；
- 单键（如 `deepread:data:v1`）整体读写 → 导出/导入天然就是"读整个对象 / 写整个对象"；
- 原子性：`JSON.stringify` 一次写入，避免多键写入中途崩溃导致不一致；
- 预留迁移：键名带版本号（`v1`），未来结构变更时可做迁移函数。

### 3.3 为什么 Hash 路由（T5）

- 静态托管（GitHub Pages / Vercel）对 `history` 路由需要重写规则，Hash 路由完全不需要；
- `#/books/xxx` 刷新、复制链接、分享均可直接到达；
- 路由变化监听 `hashchange` 事件，零依赖实现。

### 3.4 为什么 node:test（T7）

- PRD 第十章已定 `test/store.test.mjs`，且项目零依赖 → 不能引入 jest/mocha/vitest；
- Node ≥18 内置 `node:test` + `node:assert`，写法与 jest 接近，支持 `test()`/`describe()`；
- `package.json` 只需 `"test": "node --test test/"`，无任何安装步骤。

### 3.5 测试策略（详见 docs/test-plan.md）

- **只测 store.js**（纯逻辑：状态流转 / 闪回计时 / 3 本上限 / 读透判定 / 导入导出校验）；
- UI 层不写自动化测试（MVP 范围），靠 PRD 文案规范 + 手工验收清单兜底；
- 测试中用**内存假 localStorage**（`Map` 实现），不碰真实浏览器存储，保证可重复、无副作用。

---

## 4. 明确不选型（Anti-choices）

| 技术 | 为什么不选 |
|------|-----------|
| React / Vue / Svelte | 与"零依赖、无构建"冲突；MVP 5 页面 DOM 复杂度低，原生足够 |
| TypeScript | 增加构建步骤；MVP 规模下 JSDoc 类型注释已够用（store.js 中写 JSDoc） |
| Vite / webpack / Rollup | 无构建约束 |
| dayjs / date-fns | 只需"+N 天"与"相差几天"，原生 Date 足够 |
| indexedDB | 数据量远小于配额，localStorage 更简单；未来若需要大字段再迁移 |
| PWA / Service Worker | 超 MVP 范围（PRD 未要求离线优先） |
| 后端 / 账号系统 | PRD 明确 MVP 不做 |

---

## 5. 技术风险与对策

| 风险 | 等级 | 对策 |
|------|------|------|
| localStorage 被用户清除/隐私模式 | 低 | 导出 JSON 功能（P2）作备份；数据丢失可接受（本地工具定位） |
| 时区导致闪回日期错一天 | 中 | 统一存 UTC ISO 字符串；"到期判断"用本地零点对齐（详见数据库设计） |
| 单键 JSON 损坏（半写入/手动改坏） | 低 | 读取时 try/catch + 结构校验；损坏则提示并可重置（设置页） |
| 未来 PRD 加"AI 扮演听众"（已留口子） | 低 | 数据模型已按"层/闪回/卡住点"解耦，新增字段走版本迁移（v1 → v2） |

---

*本文档锁定技术选型，作为实现阶段的唯一技术依据。与 PRD 冲突时，以 PRD 为准。*
