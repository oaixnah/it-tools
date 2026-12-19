# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（数据与转换剩余三工具及共享 helper 文案分段）完成本地实现与验证并准备 PR；无阻塞                                                |
| 当前模块 | 数据与转换剩余三工具（JSON Schema Mock、Data Structure Generator、Query Transform Lab）与共享 helper（editor-history、strict-text-file-import、data-format closeLabel） |
| 当前任务 | 本分段已完成本地实现与验证；下一交付 WP-11 页面与共享 UI 内联双语块迁移，并扩展一致性检查                                                                               |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                                                        |
| 基线提交 | `main` `ee9712f`（2026-12-19）；短期分支 `refactor/wp-11-i18n-data-conversion-copy`                                                                                     |

## 目标与验收

- 目标：将 JSON Schema Mock、Data Structure Generator、Query Transform Lab 三个工具专属文案与 `editor-history`、`strict-text-file-import`、`data-format` 共享 helper 文案迁入 L2 集中 bundle；删除组件/helper 内本地文案与内联双语条件；全部用户可见文案逐字不变。
- 验收：`json-schema-mock`、`data-structure-generator`、`query-transform-lab`、`editor-history` 与 `data-format-shared` 为 `{ ui }` bundle，`strict-text-file-import` 为 `{ ui, errors }` bundle 并导出 UI 与错误 getter；六个 bundle zh/en 叶子键对齐、非空且 en 无中文；三个组件改读集中 getter；`editor-history` 保留原导出类型名与函数签名；`strictTextFileErrorMessage` 六个分支及顺序与覆盖对话框标题模板逐字一致；`data-formatter` 对话框关闭标签改读共享 getter；渲染、状态、历史、预设、编辑器历史、复制、下载、严格文件导入、无障碍与隐私边界不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{json-schema-mock,data-structure-generator,query-transform-lab,editor-history,strict-text-file-import,data-format-shared}.ts`：以 `LocalizedCopy` 与 `localizedCopy` 导出 `*CopyBundle` 与对应 getter；全部 UI 与错误分支文案逐字来自迁移前内联对象，覆盖对话框标题以 `{target}` 模板保存并由 `formatLocalizedCopy` 还原。
- 三个工具组件删除本地 `copy`/`labels` 并改读集中 getter；`editor-history.ts` 改为委托集中 getter 并保留兼容导出；`strict-text-file-import.tsx` 的错误映射与覆盖对话框改读集中 UI/错误 getter；`data-formatter.tsx` 仅迁移共享关闭标签，其余字典文案与导入行为不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查六个新增 bundle 的叶子键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移页面。
- 临时 Node/TypeScript AST/runtime 对比确认三工具全部 zh/en UI、六个 strict 错误分支与未知码、覆盖标题模板、共享编辑历史与关闭标签和迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{json-schema-mock,data-structure-generator,query-transform-lab,editor-history,strict-text-file-import,data-format-shared}.ts`。
- 修改：`src/features/tools/{json-schema-mock/json-schema-mock-tool,data-structure-generator/data-structure-generator,query-transform-lab/query-transform-lab}.tsx`、`src/features/tools/editor-history.ts`、`src/features/tools/text/strict-text-file-import.tsx`、`src/features/tools/data-format/data-formatter.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 AST/runtime 逐字对比、`pnpm i18n:check`、`pnpm lint`、全量 `pnpm test:component`、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、共享文件导入/高级数据编辑历史/worker 冷启动离线 PWA 定向 E2E、生产构建独立端口覆盖三工具主流程与编辑历史的定向 Chromium E2E 均通过（临时配置已删除，`AGENTS.md` 原 18 行受管块保持不变）。
- 收口：待本次文档更新后复跑 `docs:check` 与 `format:check`，并等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：数据与转换分类全部工具专属文案及三个共享 helper 文案现已迁入 L2 bundle；页面与共享 UI（`feedback-form`、账号、帮助、Pro、工作流页等）内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：迁移页面与共享 UI 内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
