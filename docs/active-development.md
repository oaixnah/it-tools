# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（数据库与 DevOps 剩余三工具文案分段）完成本地实现与验证并准备 PR；无阻塞                                |
| 当前模块 | 数据库与 DevOps 剩余三工具（Prettier Config Generator、ESLint Config Generator、Database Connection Inspector）                                 |
| 当前任务 | WP-11 数据库与 DevOps 剩余三工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（数据格式与转换剩余工具、共享 helper 与页面内联双语文案） |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                                |
| 基线提交 | `main` `aaada35`（2026-12-19）；短期分支 `refactor/wp-11-i18n-devops-remaining-copy`                                                            |

## 目标与验收

- 目标：将 Prettier Config Generator、ESLint Config Generator 与 Database Connection Inspector 的内联双语 UI、标签映射、方言/类别/严重级别名称与数据库诊断码文案迁入 L2 集中文案 bundle；删除组件内本地 `copyFor` 与 `diagnosticCopy` 字面量；全部用户可见文案逐字不变。
- 验收：Prettier 与 ESLint bundle 为 `{ ui }`，Database Connection Inspector bundle 为 `{ ui, diagnostics }` 并导出 UI 与诊断 getter；三工具 zh/en 叶子键对齐、非空且 en 无中文；三个组件改读集中 getter；Prettier 与 ESLint 的 `labels` 映射、数据库 `dialectNames`/`categoryNames`/`severityNames` 与全部 `CONNECTION_*` 诊断映射逐字保留；数据库未知诊断码回退 `item.message`；渲染、状态、历史、预设、编辑器历史、复制、下载、严格文件导入、无障碍与隐私边界保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{prettier-config-generator,eslint-config-generator,database-connection-inspector}.ts`：以 `LocalizedCopy` 与 `localizedCopy` 导出 `*CopyBundle` 与对应 getter；全部 UI 文案、标签/方言/类别/严重级别映射与数据库诊断提示逐字来自原组件内联 `copyFor` 与模块级 `diagnosticCopy`。
- 三个组件删除本地 `copyFor` 与数据库本地 `diagnosticCopy` 映射，改读集中 getter：`prettier-config-generator.tsx`、`eslint-config-generator.tsx` 与 `database-connection-inspector.tsx` 保留原选项、历史恢复、预设、状态、编辑器历史、复制、下载、严格文件导入、脱敏与无障碍行为；数据库诊断未知 code 继续回退 `item.message`。
- 扩展 `bilingual-consistency.test.ts` 导入并检查三个新增 bundle 的叶子键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认三工具全部 zh/en UI、嵌套标签/方言/类别/严重级别映射、诊断映射与 en 副本非空且无中文，与迁移前逐字一致（265 项检查）。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{prettier-config-generator,eslint-config-generator,database-connection-inspector}.ts`。
- 修改：`src/features/tools/{prettier-config-generator/prettier-config-generator,eslint-config-generator/eslint-config-generator,database-connection-inspector/database-connection-inspector}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript AST 逐字对比、`pnpm i18n:check`、三工具受影响组件测试（3 文件）与 project-config/database-connection/database 目录单元及模块契约测试（11 文件 85 项）、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、临时独立端口覆盖三工具主流程、键盘无障碍与编辑器历史的 8 项定向 Chromium E2E 中 7 项通过、三工具冷启动离线壳 PWA E2E 3 项通过（临时配置已删除，`AGENTS.md` 受管块保持原样）。
- 已确认既有问题：`database-connection-inspector` 键盘无障碍用例在开发与生产构建均出现 `CodeEditor` 更新监听反复调用 `updateSource` 的 React 深度更新错误；用 `main` `aaada35` 基线组件在相同环境复测同样失败，确认为既有问题，不在本次文案迁移中修复。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：数据库与 DevOps 全部工具专属文案现已迁入 L2 bundle；数据格式与转换剩余工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：迁入数据格式与转换剩余内联工具及共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
