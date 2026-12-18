# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（日期、数字与计算五工具文案分段）完成本地实现与验证并准备 PR；无阻塞           |
| 当前模块 | 日期、数字与计算五工具（Number Base Converter、Unit Converter、Math Calculator、Network Calculator、Unix Permissions） |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案迁移）                |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                       |
| 基线提交 | `main` `715a252`（2026-12-18）；短期分支 `refactor/wp-11-i18n-calculation-tools-copy`                                  |

## 目标与验收

- 目标：将 Number Base Converter、Unit Converter、Math Calculator、Network Calculator 与 Unix Permissions 的内联双语 UI、单位名称映射、校验错误文案与动态 templates 迁入 L2 集中文案 bundle，删除组件内本地 `copyFor`、`zhUnitNames` 与 `englishUnitName`；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；动态上限、进制标签、精度说明、平均输入占位符与错误模板通过 `formatLocalizedCopy` 输出与迁移前逐字一致；错误码/路径分支顺序、英文早返 `error.message`、单位名称、进制/浮点/位运算/补码与权限表达式结果、复制/下载/历史/预设/交接、DOM 与键盘无障碍行为保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{number-base-converter,unit-converter,math-calculator,network-calculator,unix-permissions}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en 的 `{ ui, errors }` bundle 并导出 `*CopyBundle` 与对应 getter；Unit Converter 与 Network Calculator 另在 bundle 顶层保存全部单位 `unitNames` 映射并导出 `*UnitNamesFor` getter；英文错误值补齐用于双语完备，运行时英文仍早返 `error.message`。
- 动态字面量以模板保存：Number Base `explicitNotice` `{maximum}`、`radixLabel` `{radix}`；Unit `precisionNotice` `{digits}` 与错误 `limitExceeded` `{maximum}`；Math `precisionNotice` `{digits}`/`{maximum}`、`placeholders.values` `{maximum}` 与错误上限 `{maximum}`；Network `precisionNotice` `{digits}` 与错误上限 `{maximum}`；Unix 错误字段 `{field}` 与上限 `{maximum}`。
- 五个组件删除本地 `copyFor`、Unit/Network 的 `zhUnitNames`/`englishUnitName` 与内联文案，改读集中 getter 并用 `formatLocalizedCopy` 格式化动态值；`localizedError` 保留原错误码/路径匹配顺序与英文早返；操作、结果报告、复制/下载、预设、历史与严格输入行为保持不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认五个工具全部 zh/en UI 文案、单位名称映射与错误分支输出和迁移前逐字一致；`radixLabel` 与旧组件 `Base`/`进制` 输出一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{number-base-converter,unit-converter,math-calculator,network-calculator,unix-permissions}.ts`。
- 修改：`src/features/tools/{number-base-converter/number-base-converter,unit-converter/unit-converter,math-calculator/math-calculator,network-calculator/network-calculator,unix-permissions/unix-permissions-workbench}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、五工具工作台组件测试与 `bilingual-consistency.test.ts`（6 文件 36 项）、Prettier 格式化、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、覆盖五工具主流程/恢复/预设/历史/交接的 10 项 Chromium E2E、5 项无障碍测试与 2 项编辑器回归测试，以及临时逐字对比均通过。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：日期、数字与计算五工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
