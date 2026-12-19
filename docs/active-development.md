# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                            |
| -------- | --------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-13 Sync 所有权收敛已完成本地实现与验证并准备 PR；无阻塞      |
| 当前模块 | WP-13：工作流同步生命周期与持久化边界归属同步模块，面板薄渲染与显式同步端口契约   |
| 当前任务 | 本任务已完成本地实现与验证；提交、推送并创建 PR，等待必需检查与仓库所有者确认合并 |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）  |
| 基线提交 | `main` `7ddf46a`（2026-12-20）；短期分支 `refactor/wp-13-sync-ownership`          |

## 目标与验收

- 目标：由一个模块拥有工作流同步生命周期与持久化边界，面板变薄，显式化与保存工作流存储的集成点；E2EE 算法、密钥、密文格式、网络协议、API、IndexedDB schema、开关、权益判定与用户可见流程保持不变。
- 验收：`SavedWorkflowSyncPort` 成为同步协调器唯一工作流存储契约，`coordinator.ts` 不再导入 `saved-workflow-storage`；无头 `panel-controller.ts` 抽取启用、恢复码、冲突三选一、只读退出窗口、离线恢复与重试状态，面板仅 `useSyncExternalStore` 订阅状态并派发命令，DOM/文案/props/交互不变；`src/lib/workflow-sync/index.ts` 提供公共门面；定向 E2E 与交付验证通过。

## 本次完成

- 新增 `src/lib/workflow-sync/saved-workflow-port.ts`，定义仅含 `listWorkflows`/`writeWorkflow`/`removeWorkflow` 的 `SavedWorkflowSyncPort`；`coordinator.ts` 全部存储参数改用该端口契约，保存工作流工作台结构兼容且无需改动。
- 新增 `src/lib/workflow-sync/panel-controller.ts`，从面板抽取完整无头状态机与命令（启动/停止、在线切换、工作区存储与回调更新、本地修订、立即同步、发现重试、启用/确认/取消、恢复码恢复、冲突三选一）；保持原 notice、只读窗口、自动同步条件与冲突解决后行为；注入的 fetcher 与状态存储工厂通过无 receiver 绑定包装调用，避免浏览器原生 `fetch` 非法调用。
- `workflow-sync-panel.tsx` 改为薄渲染：保持原 props、网络/存储注入、事件绑定与所有 DOM 分支/文案/testid，仅订阅 controller 状态并派发命令。
- 新增 `src/lib/workflow-sync/index.ts` 公共门面（仅重导出客户端、协调器、注册、controller、端口、状态存储与类型），不暴露 `service.ts`/`runtime.ts` 等服务端模块；旧路径保持可用。
- `state-storage.ts` 已使用 WP-09 统一 IndexedDB 辅助且保持 `it-tools-workflow-sync` v1 `account-state` 不变；`http.ts` 与同步路由已对齐 WP-05 内核，本次未改。
- 新增 controller 单测与面板组件测试覆盖启用与恢复码确认、已有远端密钥恢复、冲突三选一、只读窗口、发现/同步重试、离线暂停恢复、存储不可用降级及真浏览器 fetch receiver 回归。

## 涉及工作树

- 新增：`src/lib/workflow-sync/saved-workflow-port.ts`、`src/lib/workflow-sync/panel-controller.ts`、`src/lib/workflow-sync/panel-controller.test.ts`、`src/lib/workflow-sync/index.ts`。
- 修改：`src/lib/workflow-sync/coordinator.ts`、`src/features/workflows/workflow-sync-panel.tsx`、`src/features/workflows/workflow-sync-panel.test.tsx`、`docs/development-progress.md`、本交接与[开发历史归档](development-history.md)。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动原样保留，不提交。

## 验证

- 已完成：Prettier 格式化、定向同步/保存工作流单测与面板组件测试、`pnpm verify:delivery`（CI 测试环境，含 lint、format、architecture、unit/component、docs、deployment、migrations 与生产 build；build 后单独恢复 `next-env.d.ts`，PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、生产 Chromium 定向 E2E（`e2e/workflow-sync.spec.ts`）均通过。
- 收口：等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认；确认合并后删除短期分支，从 `main` 新建短期分支进入 WP-14。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-13 已收口：同步协调器只持有 `SavedWorkflowSyncPort`；不得在 `src/lib/workflow-sync` 重新导入保存工作流存储实现或 UI/工具模块；公共门面不得导出服务端模块。
- E2EE 算法/密钥/密文格式、网络协议与 API、存储 schema 与 migration、开关、权益判定、用户可见文案与流程均为行为保持契约；不修潜在同步缺陷，不新增依赖、架构规则或例外。
- 架构白名单只减不增；不把单工具 P2 修复混入框架工作包；既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续作为独立单工具缺陷评估。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支推进 WP-14 治理声明化与契约测试标准化：按批准方案将治理与契约测试改为读取声明/清单，统一模块契约测试，保留每条断言并补负向测试，不弱化校验。
