# 扎根 · 新页面设计方案：笔记库（Notes Library）

> 设计基准：现有书库页面（BooksView）。
> 目标：在统一设计语言下，构建一个管理阅读笔记与闪念想法的独立页面。

---

## 1. 页面定位

笔记库是用户阅读过程中所有“可沉淀想法”的集散地：

- **来源**：书籍深读时记录的感悟、捕捉页录入的闪念、目标页产生的思考。
- **价值**：让笔记脱离书籍详情页，形成可检索、可回顾、可连接的知识库。
- **与书库关系**：书库存放“书”，笔记库存放“想法”；两者通过书籍封面/书名产生关联。

---

## 2. 页面结构说明

```
┌─────────────────────────────────────────────────────────────┐
│ 笔记库                                  [＋ 记录想法]         │  ← page-head
├─────────────────────────────────────────────────────────────┤
│ 🔍 搜索想法… │ 全部 │ 金句 │ 疑问 │ 复盘 │ 书摘              │  ← 搜索 + 类型筛选
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ [想法类型徽标]  想法标题 / 内容摘要                      │ │
│ │ 出自《书名》 · 3 天前  ·  关联 2 个回闪                 │ │  ← note-card
│ └─────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ [想法类型徽标]  另一条想法…                             │ │
│ │ 出自《书名》 · 昨天  ·  关联 1 个卡住点                  │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 2.1 三大功能区域

1. **页头区（Page Head）**
   - 左：页面大标题“笔记库”，沿用 32px/800，底部 accent 短下划线。
   - 右：主操作按钮“＋ 记录想法”，`type="primary"` `size="large"`，跳转 `/capture` 或在当前页弹出快速录入抽屉。

2. **筛选搜索区（Filter Bar）**
   - 左侧：搜索输入框，placeholder `🔍 搜索想法…`。
   - 右侧：类型标签页（全部 / 金句 / 疑问 / 复盘 / 书摘），沿用 `Tabs` 组件。
   - 扩展说明：这是书库没有的“搜索 + 类型筛选”组合，但视觉形态与书库 Tabs 一致。

3. **笔记列表区（Note List）**
   - 使用 `Card` 组件纵向堆叠。
   - 每条笔记包含：类型徽标、内容摘要、来源书籍、时间、关联回闪/卡住点数量。
   - 空状态使用 `Empty`，文案随当前筛选条件变化。

---

## 3. 复用组件与样式细节

### 3.1 复用组件

| 组件 | 来源 | 在新页面中的用途 |
|------|------|-----------------|
| `Card` | Arco Design | 笔记卡片容器 |
| `Tabs` | Arco Design | 笔记类型筛选 |
| `Tag` | Arco Design | 笔记类型徽标（金句/疑问/复盘/书摘） |
| `Button` | Arco Design | 主操作 / 卡片操作 |
| `Input` | Arco Design | 搜索框 |
| `Empty` | Arco Design | 空状态 |
| `Spin` | Arco Design | 加载态 |
| `BookCover` | 业务组件 | 关联书籍封面缩略图 |

### 3.2 复用样式类与变量

| 类名 / 变量 | 复用来源 | 在新页面中的用法 |
|------------|--------|-----------------|
| `.books-page` → `.notes-page` | 书库页 | 页面级作用域 |
| `.page-head` / `.page-title` | 通用 | 页头与标题 |
| `.card` / `.arco-card` | 通用 | 卡片表面 |
| `.muted` | 通用 | 来源书籍、时间、弱提示 |
| `.book-cover-img` / `.book-cover-ph` | 书库 | 关联书籍封面 36×50px 缩略 |
| `--accent` `--accent-soft` | 设计令牌 | 类型徽标、hover、ink 指示条 |
| `--card` `--paper` `--line` | 设计令牌 | 背景、卡片、边框 |
| `--shadow-card` | 设计令牌 | 卡片阴影 |
| `--radius` / `--radius-sm` | 设计令牌 | 圆角 |

### 3.3 字体层级复用

| 元素 | 大小 | 字重 | 来源 |
|------|------|------|------|
| 页面标题“笔记库” | 32px | 800 | 书库 `.page-title` |
| 笔记摘要 | 15px | 400 | 正文 |
| 来源书名 | 13px | 600 | 次级文字加重 |
| 时间 / 关联数 | 12px | 400 | `.muted` |
| 类型徽标 | 12px | 600 | 书库 Tag 规范 |

---

## 4. 新功能扩展设计

### 4.1 搜索输入框

- 复用 `.arco-input` 的样式：卡片白底、8px 圆角、苔绿 hover 边框。
- 在筛选栏左侧，占据 `flex: 1`。
- 输入时实时过滤本地笔记列表（若数据量大则配合 debounce 请求接口）。
- 占位符使用搜索 emoji，保持轻量、不引入新图标库。

### 4.2 笔记类型徽标

笔记类型用 `Tag` 组件，但颜色做语义扩展：

| 类型 | 背景 | 文字 | 说明 |
|------|------|------|------|
| 金句 | `--accent-soft` | `--accent` | 书中的精华句子 |
| 疑问 | `--warn-soft` | `--warn` | 未解决的困惑 |
| 复盘 | `--ok-soft` | `--ok` | 读后的总结思考 |
| 书摘 | `--paper-deep` | `--ink-soft` | 摘录原文 |

> 这些颜色均来自现有设计令牌，没有引入新颜色，保持协调。

### 4.3 关联信息行

每条笔记底部增加一行元信息：

```
出自《明朝那些事儿顶级智慧》 · 3 天前  ·  关联 2 个回闪
```

- “出自《书名》”：书名使用 `--ink-soft` + 600 字重，可点击跳转书籍详情。
- “3 天前”：时间戳，使用 `.muted`。
- “关联 N 个回闪 / 卡住点”：弱提示，悬停显示具体标题 tooltip。

### 4.4 快速录入抽屉 / 弹窗

点击“＋ 记录想法”：

- 方案 A（推荐）：沿用 `arco-modal` 弹窗，标题“记录想法”，内容包含类型选择、文本域、关联书籍选择。
- 方案 B：跳转 `/capture` 页面。新页面与 capture 共用同一套录入组件，保证一致性。

弹窗样式复用 `.arco-modal` 的 16px 圆角、阴影、分割线规范。

### 4.5 卡片内操作

每条笔记卡片右侧提供“更多”操作：

- 编辑
- 复制
- 删除（danger）

操作按钮使用 `Button size="small"`，与书库卡片操作一致。

---

## 5. 与现有设计的衔接方式

### 5.1 布局衔接

- 沿用 `AppLayout` 壳：移动端底部 Tab，桌面端左侧边栏。
- 新增导航项：底部 Tab 与侧边栏均增加“笔记”入口（Icon `IconFile` 或 `IconBook` 旁的数字角标）。
- 主内容区继续居中，最大宽度 760px，与书库一致。

### 5.2 组件衔接

- `Tabs` 的类型筛选与书库的状态筛选使用同一套定制样式 `.notes-tabs` / `.books-tabs`，仅类名不同。
- `Card` 的悬停效果与书库卡片一致：上移、阴影、边框色变化。
- `Tag` 的胶囊样式直接复用，不重新定义。

### 5.3 视觉衔接

- 页面标题延续 32px/800 + accent 下划线，强化“这是一个与书库同级的入口页面”。
- 卡片左侧可保留 5px accent 竖条 `.note-accent`，与书库 `.book-accent` 同构。
- 搜索框与筛选栏之间的分割使用 `--line`，不引入新视觉元素。

### 5.4 交互衔接

- 整卡可点击，跳转笔记详情 `/notes/:id`（新路由，可复用 BookDetailView 的详情页结构）。
- 操作按钮阻止冒泡，与书库卡片操作行为一致。
- 加载、空状态、错误提示均复用书库模式。

---

## 6. 响应式规则

| 断点 | 布局变化 |
|------|----------|
| 移动端（< 768px） | 筛选栏改为垂直堆叠：搜索框占满整行，Tabs 在其下方可横向滚动；卡片内边距 14px。 |
| 桌面端（≥ 768px） | 搜索框与 Tabs 同一行；左侧边栏展示完整导航；卡片内边距 20px。 |

---

## 7. 数据结构建议

```ts
interface Note {
  id: string
  type: 'quote' | 'question' | 'review' | 'excerpt'
  content: string
  bookId: string
  bookTitle: string
  bookCover?: string
  createdAt: string
  flashbackCount: number
  stuckPointCount: number
}
```

---

## 8. 新增样式类预览

```css
.notes-page { }
.notes-page .page-title { /* 与 books-page 相同 */ }
.notes-filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.notes-filter-bar .notes-search { flex: 1; }
.notes-tabs { /* 复用 books-tabs 的 ink / tab 样式 */ }
.note-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  position: relative;
  overflow: hidden;
}
.note-accent { /* 复用 book-accent */ }
.note-type-tag { /* 复用 arco-tag，颜色按类型映射 */ }
.note-content { flex: 1; }
.note-summary {
  font-size: 15px;
  line-height: 1.7;
  color: var(--ink);
}
.note-meta {
  font-size: 12px;
  color: var(--ink-faint);
  margin-top: 8px;
}
.note-book-link {
  color: var(--ink-soft);
  font-weight: 600;
}
.note-book-link:hover { color: var(--accent); }
.note-cover-thumb {
  width: 36px;
  height: 50px;
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid var(--line);
  flex-shrink: 0;
}
```

---

## 9. 交付清单

- [x] 现有书库设计基准分析文档：`docs/design-books-view-analysis.md`
- [x] 新页面设计方案文档：`docs/design-notes-view-proposal.md`
- [x] 高保真静态原型：`frontend/public/prototype/notes-view.html`
