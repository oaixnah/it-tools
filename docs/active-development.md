# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（PDF、文档与文件四工具文案分段）完成本地实现与验证并准备 PR；无阻塞 |
| 当前模块 | PDF、文档与文件四工具（PDF Text Watermark、File Type Inspector、Text Encoding Inspector、Hex Viewer）       |
| 当前任务 | WP-11 四工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）         |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                            |
| 基线提交 | `main` `a7b5716`（2026-12-18）；短期分支 `refactor/wp-11-i18n-document-files-copy`                          |

## 目标与验收

- 目标：将 PDF Text Watermark、File Type Inspector（含批量组件）、Text Encoding Inspector 与 Hex Viewer 的内联双语 UI、错误提示及一致性/诊断/证据映射迁入 L2 集中文案 bundle，删除本地 `copyFor`、文案映射与错误字面量；全部用户可见文案逐字不变。
- 验收：四个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；批量模板 `tooMany`、`conflicts`、`downloadItem` 通过 `formatLocalizedCopy` 与原有单复数、上限常量保持等价；`localizedError`/`localizeItemError` 保留英文早返、原错误码/路径匹配顺序与 `CANCELLED` 处理；保留 `Intl.NumberFormat` 的 locale 条件；DOM、交互、状态、清单与下载行为不变；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{pdf-text-watermark,file-type-inspector,text-encoding-inspector,hex-viewer}.ts`：以 `LocalizedCopy` 保存 zh/en 的 `{ ui, errors }`；File Type Inspector 另含 `batch`、`consistency`、`diagnostics` 与 `batchErrors`；Text Encoding Inspector 另含 `evidence` 与 `diagnostics`，均导出对应 `*CopyBundle` 与 `*CopyFor(locale)` getter。
- `file-type-batch.tsx` 通过 `fileTypeBatchCopyFor`、`fileTypeConsistencyCopyFor` 与 `commonNonImageFileBatchCopy` 组合批量文案，`tooMany`/`conflicts`/`downloadItem` 使用 `formatLocalizedCopy` 保持原有占位符与单复数规则；批量错误保留 `missing`、`CANCELLED`、`LIMIT_EXCEEDED`、`file` 与 `fallback` 顺序。
- 五个组件删除本地 `copyFor`、`consistencyCopy`、`diagnosticCopy`、`evidenceCopy`、`localizedError` 与 `localizeItemError` 字面量；组件文案、映射与错误提示改读集中 getter，英文早返、错误码/路径匹配顺序、`Intl.NumberFormat` 条件及 DOM、状态、复制、下载、取消行为保持不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查四个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与 AST 对比确认四个工具及批量组件的全部 zh/en UI、映射、动态模板与错误分支和迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{pdf-text-watermark,file-type-inspector,text-encoding-inspector,hex-viewer}.ts`。
- 修改：`src/features/tools/{pdf-text-watermark/pdf-text-watermark,file-type-inspector/file-type-inspector,file-type-inspector/file-type-batch,text-encoding-inspector/text-encoding-inspector,hex-viewer/hex-viewer}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、受影响组件与执行器测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes target）、定向 Chromium E2E（四工具主流程、键盘无障碍及从归档提取到二进制检查的连续交接）均通过；临时逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成 PDF、文档与文件分类剩余四工具文案所有权，其余分类工具、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
