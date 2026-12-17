# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（网络与安全五工具文案分段）完成本地实现与验证并等待 PR 审查；无阻塞  |
| 当前模块 | 网络与安全五工具（Secret Scanner、Personal Data Scanner、Text Redactor、IP Address Inspector、CIDR Matcher） |
| 当前任务 | WP-11 工具文案第二分段已完成；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                      |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                             |
| 基线提交 | `main` `058a78d`（2026-12-17）；短期分支 `refactor/wp-11-i18n-security-copy`                                 |

## 目标与验收

- 目标：在 WP-11 前两分段基础上，将网络与安全五工具的内联双语 UI、标签、分类、关系及动态模板文案迁入 L2 集中文案 bundle，并继续减少内联双语条件；全部文案逐字不变。
- 验收：五个工具 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；组件从集中 getter 取值，删除本地 `copyFor`/`labels`/`categoryCopy` 及关系标签内联映射；共享敏感数据扫描器的标签 prop 改为当前 locale 的映射；迁移前后文案经逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{secret-scanner,personal-data-scanner,text-redactor,ip-address-inspector,cidr-matcher}.ts`：以 `LocalizedCopy` 保存每工具的 `{ ui, labels/categories/relationships }`，导出 `*CopyBundle`、`*CopyFor(locale)` 与对应标签/分类/关系 getter；动态提示以占位模板保存，文案逐字来自原组件。
- `secret-scanner.tsx`、`personal-data-scanner.tsx`、`text-redactor.tsx`、`ip-address-inspector.tsx`、`cidr-matcher.tsx` 删除本地 `copyFor`、标签/分类/关系映射，改从 `@/lib/i18n/tool-copy/<tool>` 取值；`showing`、`tooLarge`、`malformedLine` 使用 `formatLocalizedCopy` 结合现有上限常量格式化；`sensitive-data-scanner.tsx` 的 `labels` prop 改为当前 locale 的 `Partial<Record<SensitiveDataKind, string>>`，查询与输出不变。
- 扩展 `bilingual-consistency.test.ts`：导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 AST 对比确认五个工具的全部 UI、标签、分类与关系文案及动态模板与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{secret-scanner,personal-data-scanner,text-redactor,ip-address-inspector,cidr-matcher}.ts`。
- 修改：`src/features/tools/{secret-scanner/secret-scanner,personal-data-scanner/personal-data-scanner,text-redactor/text-redactor,ip-address-inspector/ip-address-inspector,cidr-matcher/cidr-matcher,sensitive-data-scanner/sensitive-data-scanner}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、五工具组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`、五工具定向 Chromium E2E 均通过；PWA 状态只读 `.next/pwa-budget-report.json`；临时 AST 逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成网络与安全五工具文案所有权；其余工具模块与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
