# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（数据库与 DevOps 的 Git 辅助与仓库配置五工具文案分段）完成本地实现与验证并准备 PR；无阻塞                 |
| 当前模块 | 数据库与 DevOps 五工具（Commit Message Builder、Conventional Commit Validator、Git Command Builder、Gitignore Generator、EditorConfig Generator） |
| 当前任务 | WP-11 数据库与 DevOps 的 Git 辅助与仓库配置五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案）          |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                                  |
| 基线提交 | `main` `4662ba2`（2026-12-19）；短期分支 `refactor/wp-11-i18n-git-config-copy`                                                                    |

## 目标与验收

- 目标：将 Commit Message Builder、Conventional Commit Validator、Git Command Builder、Gitignore Generator 与 EditorConfig Generator 的内联双语 UI、错误提示与诊断码文案迁入 L2 集中文案 bundle；删除组件内本地 `copyFor` 与 `localizedError`/`errorFor`/`diagnosticMessage` 字面量；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；Commit Message Builder、Conventional Commit Validator、Git Command Builder 与 Gitignore Generator 保留英文早返 `error.message`，中文读取集中错误副本并保持原错误码/路径/消息匹配顺序；Conventional Commit Validator 诊断码映射迁入 `diagnostics` 分区并保留未知码回退 `item.message`；Git Command Builder 工作流标签、Gitignore Generator 模板标签与 EditorConfig Generator 覆盖段标签映射逐字保留；渲染、状态、历史、预设、编辑器历史、复制、下载、Worker/DOM 与隐私边界保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{commit-message-builder,conventional-commit-validator,git-command-builder,gitignore-generator,editorconfig-generator}.ts`：以 `LocalizedCopy` 与 `localizedCopy` 导出 `*CopyBundle` 与对应 UI/错误/诊断 getter；Conventional Commit Validator 含 `ui`/`errors`/`diagnostics`，其余含 `ui`/`errors` 或仅 `ui`；全部 UI 文案、嵌套映射与中英文错误/诊断提示逐字来自原组件内联 `copyFor` 与本地化错误函数。
- 五个组件删除本地 `copyFor` 与本地化错误/诊断字面量，改读集中 getter：`commit-message-builder.tsx`、`conventional-commit-validator.tsx`、`git-command-builder.tsx`、`gitignore-generator.tsx` 与 `editorconfig-generator.tsx` 保留原错误码/路径匹配顺序、英文早返、状态、历史、预设、编辑器历史、复制、下载与无障碍行为；`conventional-commit-validator.tsx` 未知诊断码继续回退 `item.message`。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶子键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认五工具全部 zh/en UI、嵌套对象、诊断映射、错误分支与 en 副本非空且无中文，与迁移前逐字一致（70 项检查）。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{commit-message-builder,conventional-commit-validator,git-command-builder,gitignore-generator,editorconfig-generator}.ts`。
- 修改：`src/features/tools/{commit-message-builder/commit-message-builder,conventional-commit-validator/conventional-commit-validator,git-command-builder/git-command-builder,gitignore-generator/gitignore-generator,editorconfig-generator/editorconfig-generator}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript AST 逐字对比、`pnpm i18n:check`、五工具受影响组件测试（5 文件 15 项）与对应 git-workflow/project-config 单元与模块契约测试（7 文件 79 项）、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、临时独立端口运行覆盖五工具主流程、键盘无障碍与编辑器历史的 16 项定向 Chromium E2E、五工具冷启动离线壳 PWA E2E（临时配置已删除，`AGENTS.md` 受管块保持原样）。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：数据库与 DevOps 中 Git 辅助与仓库配置五工具专属文案已迁入 L2 bundle；其余数据库与 DevOps 工具（Prettier/ESLint 配置生成、数据库连接检查）、数据格式与转换剩余工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：迁入数据库与 DevOps 剩余工具、数据格式与转换内联工具及共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
