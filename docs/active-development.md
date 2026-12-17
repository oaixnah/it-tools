# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（文本与代码五文件文案分段）完成本地实现与验证并等待 PR 审查；无阻塞     |
| 当前模块 | 文本与代码五文件（Text Case Converter、Line Processor、Regex Tester、Text Statistics、共享 `text-tool-shared`） |
| 当前任务 | WP-11 工具文案文本分段已完成；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                         |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                |
| 基线提交 | `main` `9b0437c`（2026-12-17）；短期分支 `refactor/wp-11-i18n-text-copy`                                        |

## 目标与验收

- 目标：在 WP-11 前序分段基础上，将 Text Case Converter、Line Processor、Regex Tester、Text Statistics 及共享 `text-tool-shared` 的内联双语 UI、模式/操作/模板/统计标签与错误提示文案迁入 L2 集中文案 bundle，并继续减少内联双语条件；全部文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；四个工具组件与共享 helper 从集中 getter 取值并删除模块级标签映射及内联 `locale === "zh"` UI 条件；`commonLabels` 从共享 helper 移除且不再有导入方；`localizedError` 文案改从共享 bundle 取值且行为不变；迁移前后文案经逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{text-case-converter,line-processor,regex-tester,text-statistics,text-tool-shared}.ts`：以 `LocalizedCopy` 保存每工具 `{ ui, modes/operations/templates/statisticLabels }` 或共享 `{ ui }`，导出 `*CopyBundle` 与对应 getter；阅读时间以 `{seconds} 秒`/`{seconds} sec` 模板并由 `formatLocalizedCopy` 格式化，共享 bundle 含原 `commonLabels` 与全部本地化错误文案。
- `text-case-converter.tsx`、`line-processor.tsx`、`regex-tester.tsx`、`text-statistics.tsx` 删除本地模式/操作/模板/统计标签映射与内联双语条件，改从集中 getter 取值，DOM、交互与记录详情不变；`text-tool-shared.tsx` 删除内联 `commonLabels` 与错误提示字面量，`localizedError` 按原错误码与消息规则改读共享 bundle。
- 扩展 `bilingual-consistency.test.ts`：导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 AST 对比确认四个工具全部 UI、模式/操作/模板/统计标签与阅读时间模板及共享 helper 的公共标签与错误文案与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{text-case-converter,line-processor,regex-tester,text-statistics,text-tool-shared}.ts`。
- 修改：`src/features/tools/{text-case-converter/text-case-converter,line-processor/line-processor,regex-tester/regex-tester,text-statistics/text-statistics,text/text-tool-shared}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`、四工具定向 Chromium E2E 均通过；PWA 状态只读 `.next/pwa-budget-report.json`；临时 AST 逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成文本与代码五文件文案所有权；其余工具模块与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
