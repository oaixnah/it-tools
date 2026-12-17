# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-09 Workspace Provider 拆分与存储统一完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | 全仓框架层（非工具模块）                                                                          |
| 当前任务 | WP-09 已完成实现、测试与交付验证；下一交付 WP-10 File-batch Workbench 统一                        |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                  |
| 基线提交 | `main` `509cc79`（2026-12-17）；短期分支 `refactor/wp-09-workspace-provider`                      |

## 目标与验收

- 目标：拆分 1,538 行工具工作区 Provider；统一 4 个 IndexedDB 存储与 3 套跨标签页协议；消除 `workspace-provider` 命名冲突并保持行为兼容。
- 验收：原 Provider 导出名与客户端组合门面保留；数据库名、版本、对象仓库、键、记录版本、错误文案与会话回退不变；BroadcastChannel/localStorage 名称、键、消息格式与双读兼容不变；DOM、文案与交互不变。

## 本次完成

- 新增 `src/components/layout/tool-workspace/` 子模块（`copy.ts`、`types.ts`、`contexts.ts`、`handoff-provider.tsx`、`workspace-button.tsx`、`workflow-run-bar.tsx`、`hooks.ts`、`workspace-dialog.tsx`、`workspace-confirm-dialogs.tsx`、`provider.tsx`），将 `tool-workspace-provider.tsx` 缩为保留全部旧导出的组合门面并维持 `"use client"`；内联文案移至 `copy.ts` 与 `tool-history-copy.ts` 且内容逐字不变。
- `workspace-provider.tsx`/测试重命名为 `workspace-preference-provider.tsx`/测试，更新布局、工具壳、启动器及测试导入，消除命名冲突。
- 新增 `src/lib/workspace/indexeddb.ts`（打开数据库、请求、事务与会话回退原语）及测试；迁移 `workspace-data-storage.ts`、`history-storage.ts`、`saved-workflow-storage.ts` 与 `src/lib/workflow-sync/state-storage.ts`，保留 `it-tools-workspace-data`、`it-tools-history`、`it-tools-saved-workflows`、`it-tools-workflow-sync` 的版本、对象仓库、索引、记录版本、错误文案、回退与中止语义。
- 新增 `src/lib/workspace/cross-tab.ts` 及测试，统一工作区数据双读（BroadcastChannel + localStorage signal）、历史 BroadcastChannel 与工作区偏好 localStorage 读写/监听；迁移 `tool-workspace/provider.tsx`、`tool-history-provider.tsx` 与 `workspace-preference-provider.tsx`，保留通道名、存储键、消息格式与失败容忍语义。
- `saved-workflow-run-provider.tsx` 经核对无存储、跨标签页或旧命名依赖，保持未改。
- 新增/扩展单元与组件测试覆盖 IndexedDB 原语、跨标签页传输与偏好/历史/工具工作区 Provider；未改存储 schema、版本、键、TTL、限制、隐私边界或同步逻辑，未修复潜在跨标签页缺陷，未新增依赖。

## 涉及工作树

- 新增：`src/lib/workspace/indexeddb.ts`、`indexeddb.test.ts`、`cross-tab.ts`、`cross-tab.test.ts`、`src/components/layout/tool-workspace/*`、`tool-history-copy.ts`、`workspace-preference-provider.tsx`、`workspace-preference-provider.test.tsx`。
- 修改：`src/lib/workspace/{workspace-data,history,saved-workflow}-storage.ts`、`src/lib/workflow-sync/state-storage.ts`、`src/components/layout/{tool-workspace-provider.tsx,tool-workspace-provider.test.tsx,tool-workspace-provider.unmount.test.tsx,tool-history-provider.tsx,tool-shell.tsx,tool-launcher.tsx,content-recommender.test.tsx}`、`src/app/[locale]/layout.tsx`、本交接与进度/历史文档。
- 删除（由新位置替代）：`src/components/layout/workspace-provider.tsx`、`workspace-provider.test.tsx`。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动与构建机械替换的 `next-env.d.ts` 不提交。

## 验证

- 已完成：`pnpm vitest run --project unit src/lib/workspace src/lib/workflow-sync/state-storage.test.ts`、目标组件测试、`pnpm verify:quick`（含 lint、format、architecture、unit/component 与 docs 检查）、定向 Chromium E2E（连续工作区、交接、保存工作流、草稿与历史持久化）与 `pnpm verify:module`（含生产构建与完整 PWA 离线套件）均通过；PWA 条目/字节与预算状态只读 `.next/pwa-budget-report.json`。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- IndexedDB 数据库名、版本、对象仓库、键、记录版本、错误文案与回退语义，以及跨标签页通道名、存储键与消息格式均为兼容契约；后续 WP-13 复用统一原语时不得改变既有数据格式。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-09 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-10 File-batch Workbench 统一，并保留 WP-09 统一 IndexedDB 原语供 WP-13 复用。
