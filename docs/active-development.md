# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（归档三工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 归档三工具（Archive Creator、Archive Inspector、Archive Entry Extractor）                               |
| 当前任务 | WP-11 归档三工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移） |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                        |
| 基线提交 | `main` `b0cc12b`（2026-12-17）；短期分支 `refactor/wp-11-i18n-archive-copy`                             |

## 目标与验收

- 目标：将 Archive Creator、Archive Inspector 与 Archive Entry Extractor 的内联双语 UI、错误提示及 Inspector 诊断文案迁入 L2 集中文案 bundle，删除本地 `copyFor`、`diagnosticCopy` 与错误字面量；全部用户可见文案逐字不变。
- 验收：三个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；三个组件改从集中 getter 取值；`localizedError` 保留英文早返、原错误码/路径匹配顺序（含 Creator 的 `.path` 后缀分支）与 `CANCELLED` 处理；保留 `Intl.NumberFormat` 的 locale 条件；DOM、交互、状态与交接行为不变；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{archive-creator,archive-inspector,archive-entry-extractor}.ts`：以 `LocalizedCopy` 保存 zh/en 的 `{ ui, errors }` 与 Inspector 的 `{ ui, diagnostics, errors }` bundle，导出 `*CopyBundle`、`*CopyFor(locale)`、`*ErrorCopyFor(locale)` 与 `archiveInspectorDiagnosticCopyFor(locale)`；UI、诊断与中文错误文案逐字来自原组件 `copyFor`、`diagnosticCopy` 与 `localizedError`；英文错误文案仅为双语完备补齐，运行时英文仍直返 `error.message`。
- 三个组件删除本地 `copyFor`、`localizedError` 及 Inspector 的 `diagnosticCopy` 常量；组件文案与诊断改读集中 getter，`localizedError` 保留原英文早返和错误码/路径匹配顺序；Creator 的 `error.path?.endsWith(".path")` 判断、`Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en")`、DOM、状态、交接、下载与取消行为保持不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查三个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与 AST 对比确认三个工具全部 zh/en UI、Inspector 诊断映射及 `localizedError` 分支与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{archive-creator,archive-inspector,archive-entry-extractor}.ts`。
- 修改：`src/features/tools/{archive-creator/archive-creator,archive-inspector/archive-inspector,archive-entry-extractor/archive-entry-extractor}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、双语一致性与三个受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes target）、归档定向 Chromium E2E（三工具主流程、内存交接与无障碍）均通过；临时逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成归档三工具文案所有权，其余 PDF/文档与文件分类工具、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
