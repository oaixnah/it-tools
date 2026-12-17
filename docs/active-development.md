# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                      |
| -------- | ------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（框架分段）完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | 全仓框架层（非工具模块）                                                                    |
| 当前任务 | WP-11 框架分段已完成；下一交付 WP-11 后续分段（工具与页面内联双语文案迁移）                 |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）            |
| 基线提交 | `main` `7942a5d`（2026-12-17）；短期分支 `refactor/wp-11-i18n-ownership`                    |

## 目标与验收

- 目标：建立字典与文案 bundle 所有权，拆分字典子模块并集中框架、Provider、离线/PWA 元数据与共享工作台文案，减少内联双语条件且全部文案逐字不变。
- 验收：`getDictionary` 组合后的顶层形状与既有字段逐字不变；字典与文案 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；类型断言锁定 key 完备；框架层调用方均从字典或共享文案助手取值；旧字典与文案包装输出与迁移前逐字一致；旧内联双语 AST 扫描保留以拦截尚未迁移的代码。

## 本次完成

- L2 字典拆为 `src/lib/i18n/dictionaries/{core,pwa,tools,workspace,workflows}.ts`，`dictionaries.ts` 保留兼容门面、类型重导出与原有不支持 locale 抛错；新增 `copy.ts` 的 `localizedCopy` 与 `formatLocalizedCopy`。
- 字典新增 `layout.{toolShell,notFound}`、`pwa.{manifest,offlinePage,offlineShell}`、`fileBatchWorkbench`、`workspace`、`history` 与 `workflows.run` 静态模板；语言徽标按目标语言键值保留 `EN`/`中`；历史动作标签迁至 `historyActionDictionaries` 且标签输出不变。
- 迁移 `tool-shell`、`language-switch`、`not-found`、`offline/page`、`offline-tool-shell`、`pwa/offline-config` 的 manifest 元数据、`tool-workspace/copy.ts`、`tool-history-copy.ts`、`workspace/history-actions.ts` 与 `commonNonImageFileBatchCopy`，共享工作台公共文案由 `fileBatchWorkbench` 模板格式化；工具专属 `copyFor` 仍按后续分段落保留。
- 扩展 `bilingual-consistency.test.ts`：字典源从旧扫描排除，新增子模块 bundle 叶键对齐/非空/en 无中文检查，旧 AST 扫描继续拦截未迁移代码；新增字典 key 完备类型断言、运行时叶键对齐、徽标、历史动作与 copy 助手测试；补充 manifest 元数据与语言切换徽标测试。

## 涉及工作树

- 新增：`src/lib/i18n/copy{,.test}.ts`、`src/lib/i18n/dictionaries/{core,pwa,tools,workspace,workflows}.ts`。
- 修改：`src/lib/i18n/{dictionaries.ts,dictionaries.test.ts,bilingual-consistency.test.ts}`、`src/lib/pwa/{offline-config.ts,config.test.ts}`、`src/lib/workspace/history-actions.ts`、`src/components/layout/{language-switch.tsx,language-switch.test.tsx,offline-tool-shell.tsx,tool-shell.tsx,tool-history-copy.ts,tool-workspace/copy.ts}`、`src/app/[locale]/not-found.tsx`、`src/app/offline/page.tsx`、`src/features/tools/non-image-file-batch-workbench.tsx`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、定向字典/copy/PWA/历史动作单测、受影响布局与批量工作台组件测试、`pnpm test:unit`、`pnpm test:component`、`pnpm lint`、`pnpm architecture:check`、`pnpm build`、Chromium E2E 全套、`pnpm verify:quick`、`pnpm docs:check` 均通过；PWA 状态只读 `.next/pwa-budget-report.json`；临时快照对比确认旧字典、`workspaceCopy`、`historyCopy`、`workflowRunCopy` 与 `historyActionLabels` 迁移前后逐字一致。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成框架所有权与共享工作台公共文案；各工具模块与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 字典顶层 key 形状、既有文案、语言列表、cookie、路由、PWA manifest/离线输出与历史动作标签均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-11 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按模块把工具模块与页面级内联双语文案迁入各自文案 bundle，扩展一致性检查覆盖后仍保留旧扫描直至清零，不改变文案、DOM 或行为。
