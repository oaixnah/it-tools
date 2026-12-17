# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                    |
| -------- | ----------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-10 File-batch Workbench 统一完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | 全仓框架层（非工具模块）                                                                  |
| 当前任务 | WP-10 已完成实现、测试与交付验证；下一交付 WP-11 i18n 所有权集中（分段）                  |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）          |
| 基线提交 | `main` `882db6c`（2026-12-17）；短期分支 `refactor/wp-10-file-batch-workbench`            |

## 目标与验收

- 目标：将图片与非图片批量工作台收敛为无头状态机、通用表现层插槽与契约适配器，统一产物契约抽象。
- 验收：两台工作台现有组件行为、校验优先级、队列语义、取消、结果释放、清单/ZIP 命名与格式不变；原导出名保留为薄封装；图片工具调用方无需改动；DOM、视觉、文案、限制与隐私边界不变。

## 本次完成

- L1 新增 `src/lib/tools/file-batch/workbench-state.ts`（选择校验与 reducer 状态机）及测试；新增 `artifact-contract.ts` 统一 `manifest` / `raster-image-archive` 产物契约及测试；`non-image-contract.ts` 增加 manifest 适配器与测试；新增 `src/lib/tools/image-transformation/batch-artifact.ts`（编号命名、归档输出收集、栅格归档适配器）及测试，原逻辑保持不变。
- L3 新增 `src/features/tools/file-batch-workbench/use-file-batch-workbench.ts` 共享无头 hook（队列、订阅、结果表、取消、resetKey、内容变化回调、打包 controller）与 `slots.tsx` 通用插槽（拖放、文件选择、选择摘要、文件列表、预览、控制区、进度、结果项、校验提示）及组件测试。
- `non-image-file-batch-workbench.tsx` 改为共享状态机/插槽薄封装，保留原导出；Hash/HMAC、SRI、File Type Inspector 三个批量调用方改用 `createNonImageFileBatchArtifactContract`。`image-batch-workbench.tsx` 删除重复状态机，改为共享 hook/插槽与栅格归档，重导出原编号命名与归档收集 helper，保持原组件与 hook 导出兼容。
- 更新注册一致性共享 feature 目录声明以纳入 `file-batch-workbench`；未改校验规则、文案、限制、队列语义、产物格式、视觉或单工具逻辑。

## 涉及工作树

- 新增：`src/lib/tools/file-batch/{artifact-contract,workbench-state}{,.test}.ts`、`src/lib/tools/image-transformation/batch-artifact{,.test}.ts`、`src/features/tools/file-batch-workbench/{use-file-batch-workbench.ts,slots.tsx,slots.test.tsx}`。
- 修改：`src/lib/tools/file-batch/non-image-contract{,.test}.ts`、`src/lib/tools/registration-consistency.test.ts`、`src/features/tools/{non-image-file-batch-workbench.tsx,image-batch-workbench.tsx}`、`src/features/tools/{hash-hmac/hash-file-batch.tsx,sri-integrity/sri-file-batch.tsx,file-type-inspector/file-type-batch.tsx}`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动与构建机械替换的 `next-env.d.ts` 不提交。

## 验证

- 已完成：`pnpm exec vitest run --project unit src/lib/tools/file-batch src/lib/tools/image-transformation`、受影响组件测试、`pnpm test:unit`、`pnpm test:component`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm build`、定向 Chromium 桌面/移动批量 E2E（四个图片批量 spec 与 Hash/HMAC、SRI、File Type Inspector 批量用例）均通过；`pnpm verify:quick` 与 `pnpm docs:check` 通过（PWA 状态只读 `.next/pwa-budget-report.json`）。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 批量工作台选择校验优先级、队列生命周期、释放结果、编号命名、归档输出筛选与清单换行 JSON 格式均为兼容契约；后续 WP-11 i18n 拆分不得改动行为或文案。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-10 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-11 i18n 所有权集中（分段），复用现有 `ToolWorkspaceProvider` 组合门面与共享批量工作台边界。
