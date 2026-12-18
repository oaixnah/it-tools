# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（文本与代码剩余五工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 文本与代码剩余五工具（Text Diff、Merge Conflict Resolver、Markdown Workbench、Text Generator、Unicode Inspector） |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）               |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                  |
| 基线提交 | `main` `bc3542e`（2026-12-18）；短期分支 `refactor/wp-11-i18n-text-code-remaining-copy`                           |

## 目标与验收

- 目标：将 Text Diff、Merge Conflict Resolver、Markdown Workbench、Text Generator 与 Unicode Inspector 的内联双语 UI、Markdown 本地 `copyFor`、Text Generator 类型标签、Unicode 模式标签、动态模板与上传/覆盖确认文案迁入 L2 集中文案 bundle，删除组件内本地内联双语；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；Text Diff 上传 aria、Merge 错误行号/冲突编号/行范围/自定义内容 aria/冲突计数与 Unicode 查询计数通过 `formatLocalizedCopy` 输出与迁移前完全一致；Markdown 原 `copyFor` 与 Text Generator 原 `labels` 键值与旧实现逐字一致并补齐新上传/覆盖目标键；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{text-diff,merge-conflict-resolver,markdown-workbench,text-generator,unicode-inspector}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en bundle，导出 `*CopyBundle` 与对应 getter；Text Generator 与 Unicode Inspector 另导出 `textGeneratorKindLabelsFor` 与 `unicodeInspectorModeLabelsFor` 映射 getter；动态文案以占位模板与 `formatLocalizedCopy` 保留原数值、标点与单位格式。
- 五个组件删除本地 `zh` 条件、Markdown 原 `copyFor` 与 Text Generator 原 `labels`：Text Diff 使用 `uploadSide` 模板与覆盖目标文案，Merge Conflict Resolver 使用六个动态模板保留错误行号、冲突编号、行范围、自定义内容 aria、冲突块与已解决计数文本，Markdown 的 `warningText` 改为接收集中 copy，Text Generator 使用 `sourceLabel` 与集中类型标签，Unicode Inspector 使用模式标签与 `lookupCount` 模板；worker 错误仍直接返回 `error.message`，保留共享文本导入错误 helper、编辑历史和全部 DOM/交互/复制/下载/取消行为。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与旧源码对比确认五个工具全部 zh/en UI、原 Markdown `copyFor` 全部键、原 Text Generator 类型标签、动态模板输出及新补齐键与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{text-diff,merge-conflict-resolver,markdown-workbench,text-generator,unicode-inspector}.ts`。
- 修改：`src/features/tools/{text-diff/text-diff-tool,merge-conflict-resolver/merge-conflict-resolver,markdown-workbench/markdown-workbench,text-generator/text-generator,unicode-inspector/unicode-inspector}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、五个受影响组件与变换测试、`pnpm lint`、`pnpm architecture:check`、`pnpm format:check`、覆盖五工具主流程/严格文本导入覆盖/编辑历史与键盘无障碍的定向 Chromium E2E、`pnpm verify:quick`（含 `docs:check`）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）及临时逐字对比均通过。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成文本与代码剩余五工具文案所有权，其余分类工具、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
