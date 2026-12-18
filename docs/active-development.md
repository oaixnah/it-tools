# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（日期与时间五工具文案分段）完成本地实现与验证并准备 PR；无阻塞                  |
| 当前模块 | 日期与时间五工具（Business Day Calculator、Countdown、Date Difference & Age、Time Zone Converter、Unix Time Converter） |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                     |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                        |
| 基线提交 | `main` `9336453`（2026-12-18）；短期分支 `refactor/wp-11-i18n-date-time-copy`                                           |

## 目标与验收

- 目标：将 Business Day Calculator、Countdown、Date Difference & Age、Time Zone Converter 与 Unix Time Converter 的内联双语 UI、动态文案、来源格式标签与错误提示迁入 L2 集中文案 bundle，删除本地 `copyFor`、`sourceFormatLabels` 与 `localizedError` 字面量；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；英文错误仍早返 `error.message`，中文错误保持原错误码/路径/消息匹配顺序与动态数值模板；Countdown 候选、Time Zone 目标计数/移除按钮/候选标题通过 `formatLocalizedCopy` 输出与迁移前完全一致文本；Unix `sourceFormats` 映射与旧标签逐字一致；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{business-day,countdown,date-difference,time-zone-converter,unix-time-converter}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en bundle，导出 `*CopyBundle` 与对应 getter；前四个为 `{ ui, errors }`，Unix Time Converter 为 `{ ui, sourceFormats, errors }`；动态文案以占位模板与 `formatLocalizedCopy` 保留原数值与常量格式化。
- 五个组件删除本地 `copyFor`、Unix `sourceFormatLabels` 与 `localizedError` 字面量，组件、来源格式与错误提示改读集中 getter；business-day 保留周末/节假日/工作日/起止日期分支顺序，countdown 保留目标日期时间/时区/请求分支与候选编号模板，date-difference 保留截至早于出生、日期标签与空/超限/无效分支，time-zone-converter 保留来源/目标时区与当地日期时间分支及 targetCount/removeTimeZone/candidate 模板，unix-time-converter 保留空/超限/无效分支。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与旧源码对比确认五个工具全部 zh/en UI、动态模板、错误分支及 Unix 来源格式标签与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{business-day,countdown,date-difference,time-zone-converter,unix-time-converter}.ts`。
- 修改：`src/features/tools/{business-day/business-day-workbench,countdown/countdown-workbench,date-difference/date-difference-workbench,time-zone-converter/time-zone-converter,unix-time-converter/unix-time-converter}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、五个受影响组件与五个变换测试、`pnpm lint`、`pnpm architecture:check`、覆盖五工具主流程的定向 Chromium E2E、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes target）及临时逐字对比均通过。
- 收口：`pnpm verify:quick`（含 lint、`format:check`、architecture、unit/component 与 `docs:check`）；待确认 PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成日期与时间五工具文案所有权，其余分类工具、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
