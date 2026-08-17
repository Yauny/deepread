# 测试计划（Test Plan）

> 项目：深读（DeepRead）MVP v1.0
> 依据：PRD 第十、十一章 + `docs/tech-selection.md` T7
> 状态：已评审，可进入实现
> 日期：2026

---

## 1. 测试策略总览

| 维度 | 策略 |
|------|------|
| 自动化范围 | **只测 `frontend/src/store/store.ts`**（纯业务逻辑，无 DOM 依赖） |
| UI 测试 | MVP 不做自动化；以**手工验收清单**兜底 |
| 运行方式 | `npm test`（= `vitest run`，Vite 生态，Node 环境） |
| 存储隔离 | 测试使用**内存假 localStorage**（`Map` 实现），不污染真实存储 |
| 时钟隔离 | store 接受 `now()` 注入，测试用固定/可推进的假时钟，保证可重复 |

**测试金字塔（本 MVP 适用）：**

```
        ▲  手工验收（UI 文案/交互，PRD 第九章清单）
       / \
      /   \    单元测试（store.ts 业务规则，Vitest）
     /_____\
```

---

## 2. 测试基础设施

### 2.1 假 localStorage（test 内定义）

```javascript
// test/helpers/fakeStorage.js
function createFakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _dump: () => Object.fromEntries(map), // 测试断言用
  };
}
```

### 2.2 假时钟（test 内定义）

```javascript
// 固定起点 2026-08-16T00:00:00Z，可调用 advance(days) 推进
function createFakeClock(isoStart = '2026-08-16T00:00:00.000Z') {
  let t = Date.parse(isoStart);
  return { now: () => new Date(t), advance: (ms) => { t += ms; } };
}
```

### 2.3 store 初始化约定

```typescript
import { createStore } from './src/store/store';
const store = createStore({ storage: fakeStorage, now: clock.now });
```

> 要求 `frontend/src/store/store.ts` 将 `createStore` 作为具名导出，且不引用 `window/document/localStorage` 全局（通过参数注入），这是可测性的硬性契约（见 tech-selection §3.5）。测试文件位置：`frontend/src/store/store.test.ts`。

---

## 3. 单元测试用例清单（store.test.ts）

> 每个用例标注优先级：P0 = 核心流程必须测；P1 = 重要但可后补。

### 3.1 书籍 CRUD 与状态流转

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| B1 | 添加书籍（书名+作者） | 创建 book + 5 条 layer（全 not_started）；status=pending；currentLayer=1 | P0 |
| B2 | 书名为空/纯空格 | 拒绝，抛错 `TITLE_REQUIRED` | P0 |
| B3 | 作者省略 | author 为空串，不报错 | P1 |
| B4 | 添加第 4 本深读书 | 拒绝，抛错 `LIMIT_REACHED` | P0 |
| B5 | 进入详情页（pending） | 转 deep_reading；5 条 layer 保留 | P0 |
| B6 | 满 3 本时进入详情页 | 转 deep_reading 但返回 warning:LIMIT | P0 |
| B7 | 软删除（放弃） | status=abandoned；层/闪回/卡住点全部保留 | P0 |
| B8 | 恢复 | abandoned→pending；进度原样 | P0 |
| B9 | 彻底删除 | book + 关联 layers/recalls/stuckPoints 全部消失 | P0 |
| B10 | 放弃原因 | abandonedReason 落库 | P1 |

### 3.2 层状态流转

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| L1 | L1 未完成时写 L2 | 拒绝（LOCKED） | P0 |
| L1b | L1 完成前保存 L1 草稿 | not_started→draft，可重复保存 | P0 |
| L2 | 完成 L1 | draft→completed，记 completedAt | P0 |
| L3 | 完成 L1 后解锁 L2 | L2 可写 | P0 |
| L4 | 已完成层再次写入 | 拒绝（READONLY） | P0 |
| L5 | 完成 L1-L4 后解锁教出层 | L5 可写，无需等闪回 | P0 |
| L6 | 教出层未到四层完成 | L5 锁定 | P1 |
| L7 | currentLayer 推进 | 完成第 N 层后 currentLayer=N+1 | P1 |

### 3.3 闪回计时（核心）

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| R1 | L1 完成 +3 天内 | 第 1 次未到期，submitRecall 拒绝（NOT_DUE） | P0 |
| R2 | L1 完成 +3 天整 | 第 1 次到期，可提交 | P0 |
| R3 | 提交第 1 次 +7 天内 | 第 2 次未到期 | P0 |
| R4 | 提交第 1 次 +7 天 | 第 2 次到期，可提交 | P0 |
| R5 | 提交第 2 次 +15 天 | 第 3 次到期，可提交 | P0 |
| R6 | 3 次全提交 | recalls 3 条，round 1/2/3 各一 | P0 |
| R7 | 逾期 7 天内 | listDueRecalls 仍包含（提醒中） | P0 |
| R8 | 逾期超 7 天 | 不再出现在 listDueRecalls；overdue 标 true | P0 |
| R9 | 逾期天数计算 | overdueDays = 实际天数 | P1 |
| R10 | 空 example 提交 | 拒绝（EXAMPLE_REQUIRED） | P1 |
| R11 | 闪回进度 x/3 | count 正确 | P1 |

### 3.4 读透判定

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| M1 | 四层 + 3 闪回 + 教出层全完成 | isMastered=true，status=mastered | P0 |
| M2 | 缺教出层 | 不判定（还差最后一步文案） | P0 |
| M3 | 缺某次闪回 | 不判定 | P0 |
| M4 | 缺某一层 | 不判定 | P0 |
| M5 | mastered 后再次提交 | 拒绝（ALREADY_MASTERED）或无害 | P1 |

### 3.5 卡住点

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| S1 | 添加（layer=2, location, question） | open 记录创建 | P0 |
| S2 | question 为空 | 拒绝 | P1 |
| S3 | 教出层"讲不明白"按钮 | 生成 layer=5 卡住点 | P0 |
| S4 | 解决 | open→resolved，answer+resolvedAt 落库 | P0 |
| S5 | 未解决计数 | openCount 正确（详情页横幅用） | P1 |

### 3.6 导入导出与健壮性

| # | 用例 | 预期 | 级别 |
|---|------|------|------|
| E1 | 导出 → 导入 往返 | 数据完全一致（含所有实体） | P0 |
| E2 | 导入非法 JSON | 拒绝，抛错 INVALID_JSON | P0 |
| E3 | 导入缺数组字段 | 拒绝或按空数组补齐（设计定：拒绝） | P1 |
| E4 | 导入含外键悬空记录 | 丢弃悬空记录，返回统计 | P1 |
| E5 | 导入旧格式（裸四数组，无 schemaVersion） | 迁移补齐 schemaVersion，数据保留 | P1 |
| E6 | localStorage 损坏（坏 JSON） | 备份原串到 corrupt-backup，返回空库不崩溃 | P0 |
| E7 | resetAll | 全部清空，键删除 | P0 |
| E8 | ID 唯一性 | 多次添加 ID 无重复 | P1 |

---

## 4. 手工验收清单（UI，PRD 第九章文案规范）

> 开发完成后的回归清单，逐条人工过一遍。

| # | 场景 | 验收点 |
|---|------|--------|
| U1 | 移动端布局 | 375px 宽度下无横向滚动，底部导航可用 |
| U2 | 桌面端 | ≥768px 合理利用宽度，不破坏阅读流 |
| U3 | 添加第 4 本 | 提示"深耕一本书再开启下一本吧，你已同时深读3本" |
| U4 | 满 3 本进详情 | 横幅"请先完成一本再进行下一本"，L1 不可编辑 |
| U5 | 锁定层点击 | 提示"先完成第X层，再来看这里" |
| U6 | 完成 L1 | toast "🎉 恭喜完成第1层！3天后将触发第一次闪回" |
| U7 | 完成 L2-L4 | "🎉 恭喜完成第X层！" |
| U8 | 完成教出层 | "🎉 四层读透 + 讲稿完成！你已能把它讲给别人了" |
| U9 | 3 次闪回完成未教出 | "🎉 三次闪回完成！还差最后一步：教出层" |
| U10 | 读透 | "🎉 这本书已读透！已移入'已读透'列表"；成果页含落款 |
| U11 | 闪回到期提醒 | "《书名》第X次闪回到期，趁记忆还在，写个例子吧" |
| U12 | 逾期警告 | 橙色状态"已逾期X天" |
| U13 | 放弃弹窗 | "确定放弃吗？你已读到第X层。（输入原因可选）" |
| U14 | 软删除/恢复/彻底删除 | 行为符合 PRD 4.1，彻底删除二次确认 |
| U15 | 导出/导入/重置 | 设置页三项可用，导入校验提示 |
| U16 | 已完成层只读 | 不可编辑，无保存按钮 |

---

## 5. 运行与 CI

```bash
npm test        # = vitest run
```

- 本地（在 `frontend/` 下）：`npm test` 即可，无需额外配置（frontend/vite.config.ts 内联 test 配置）；
- CI（可选，GitHub Actions）：`actions/setup-node@v4` + `npm ci` + `npm test`，仅需 Node ≥ 18；
- 测试通过标准：全部用例 P0 通过 + P1 尽量通过（P1 未过需说明理由）。

---

## 6. 测试数据示例（用例 B5/R2 的种子数据）

```typescript
const clock = createFakeClock('2026-08-16T00:00:00.000Z');
const store = createStore({ storage: createFakeStorage(), now: clock.now });

// 完成 L1（触发第 1 次闪回计时）
store.addBook({ title: '刻意练习', author: '安德斯·埃里克森' });
store.enterBookDetail('b1');
store.saveLayerDraft('b1', 1, '我觉得这本书核心在讲：通过刻意练习成为专家');
store.completeLayer('b1', 1);

// +3 天后第 1 次闪回到期
clock.advance(3 * 86400000);
// submitRecall('b1', '用一句话复述核心……') 应成功
```

---

*实现顺序建议：先写 store.ts + 测试（TDD 于核心规则），再写 UI。任务拆解见 `docs/task-breakdown.md`。*
