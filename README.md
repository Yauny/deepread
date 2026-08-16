# 深读（DeepRead）

> **思考健身房** —— 用四层输出 + 闪回 + 教出层，帮你把一本书读透，直到能用自己的话讲给别人听。

AI 时代替我们思考，短视频夺走了我们的专注力。"深读"不是一个读书打卡工具，而是一个把阅读变成**认知资产**的本地工具：不奖励读了多少，只奖励留下多少。

## 快速开始

```bash
# 运行单元测试（Node ≥ 18，零依赖）
npm test

# 本地预览（ES Modules 需要静态服务器，不能直接双击 index.html）
npm run serve        # 或任意静态服务器：npx serve / VSCode Live Server
```

访问 `http://localhost:3000`（以 serve 输出为准）。

## 技术栈

| 项 | 选型 |
|----|------|
| 前端 | 原生 JS（ES Modules），**零依赖、无构建** |
| 存储 | localStorage 单键（`deepread:data:v1`），无后端 |
| 路由 | Hash 路由（`#/books/:id`），静态托管即可部署 |
| 测试 | Node 内置 `node --test` |
| 部署 | GitHub Pages / Vercel / Netlify 任一纯静态托管 |

完整决策与理由见 [docs/tech-selection.md](docs/tech-selection.md)。

## 目录结构

```
deepread/
├── index.html              入口壳（顶栏 + 底部导航 + #app）
├── css/style.css           移动优先样式（暖纸色阅读风）
├── js/
│   ├── store.js            数据层：localStorage + 全部业务规则（纯逻辑，可单测）
│   ├── ui.js               toast / 弹窗 / HTML 转义 / 日期格式化
│   ├── router.js           Hash 路由
│   ├── views/              五个页面视图（home / books / bookAdd / bookDetail / settings）
│   └── app.js              启动入口
├── test/store.test.mjs     Node 单元测试
├── docs/                   设计文档（见下）
└── PRD-v2.md               产品需求文档（定稿）
```

## 设计文档索引

| 文档 | 内容 |
|------|------|
| [docs/tech-selection.md](docs/tech-selection.md) | 技术选型与架构决策（10 项决策 + 理由） |
| [docs/database-design.md](docs/database-design.md) | localStorage 数据模型 v1、实体设计、迁移、导入导出 |
| [docs/state-machine.md](docs/state-machine.md) | 书籍/层/闪回状态机、3 本上限、读透判定 |
| [docs/test-plan.md](docs/test-plan.md) | 单元测试用例清单 + UI 手工验收清单 |
| [docs/task-breakdown.md](docs/task-breakdown.md) | 开发任务拆解（Day 1-5）与验收标准 |

## 产品核心（摘自 PRD）

- **两段式读透模型**：内化（闪回：3 天复述 → 7 天联系生活 → 15 天准备讲课）+ 外化（教出层：讲给没读过这本书的人）
- **读透 = 四层完成 + 3 次闪回完成 + 教出层完成** → 移入"已读透"，展示毕业证书
- **深读中最多 3 本**（添加 + 进详情双重检查）
- **已完成层只读**（"提交即定格"）

## 当前状态

- [x] 前置准备：技术选型、数据库设计、状态机、测试计划、任务拆解（`docs/`）
- [x] 项目脚手架：目录结构、模块骨架、冒烟测试
- [ ] Day 1-5 功能实现（见 [docs/task-breakdown.md](docs/task-breakdown.md)）
