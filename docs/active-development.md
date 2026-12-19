# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（账号与工作流工作台文案分段）完成本地实现与验证并准备 PR；无阻塞                              |
| 当前模块 | 账号与工作流工作台内联双语文案（account-workbench、automation-api-keys、team-spaces、saved-workflows-workbench、workflow-sync-panel） |
| 当前任务 | 本分段已完成本地实现与验证；下一交付 WP-11 后续分段，盘点并迁移剩余内联双语文案并保留旧扫描                                           |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                      |
| 基线提交 | `main` `c0559f1`（2026-12-19）；短期分支 `refactor/wp-11-i18n-account-workflows-copy`                                                 |

## 目标与验收

- 目标：将账号与工作流工作台的五个内联双语 copy 块迁入 `src/lib/i18n/ui-copy/` 下的 L2 集中 bundle；删除本地内联副本与内联双语条件；全部用户可见文案、DOM 与行为逐字不变。
- 验收：五个 bundle 以 `LocalizedCopy`/`localizedCopy` 导出 `*CopyBundle` 与对应 getter；账号认证方式映射与安全会话徽标、Automation 限额、团队删除确认短语、工作流步骤模板与限制参数、同步状态文案逐字保持；`bilingual-consistency.test.ts` 登记五个 bundle 并将旧扫描根覆盖 `src/features`；时间格式与搜索索引两处非文案 locale 条件保留；旧内联双语与中文 UI AST 扫描继续保留至清零；状态、路由、cookie、语言列表、元数据/SEO、隐私、离线/PWA 与部署策略不变。

## 本次完成

- 新增 `src/lib/i18n/ui-copy/{account-workbench,automation-api-keys,team-spaces,saved-workflows-workbench,workflow-sync-panel}.ts`：以 `LocalizedCopy`/`localizedCopy` 导出五个 `*CopyBundle` 与 `*CopyFor` getter；动态文案使用 `formatLocalizedCopy` 还原 `{phrase}`、`{keys}`/`{runs}`、`{confirmation}`、`{minimumSteps}`/`{maximumSteps}`/`{maximumRecords}`、`{index}`、`{count}` 模板；认证方式映射、账单状态、角色与权限事件映射逐字保留。
- `account-workbench.tsx`、`automation-api-keys.tsx`、`team-spaces.tsx`、`saved-workflows-workbench.tsx` 与 `workflow-sync-panel.tsx` 删除本地 `copy`/`copyFor`/`methodLabel` 与内联徽标双语条件并改读集中 getter；`ToolPicker` 改用公开 copy 类型；日期格式与搜索索引 locale 条件、既有静态标签与所有状态/交互逻辑保持不变。
- 扩展 `bilingual-consistency.test.ts`：登记五个新 bundle，并将扫描根扩展到 `src/features` 覆盖 account 与 workflows；旧内联双语与中文 UI AST 扫描继续保留。
- 临时 Node/TypeScript 对比脚本以 `c0559f1` 基线核对五个旧 copy 与当前 getter：逐字段断言覆盖两语言、全部模板不同参数、认证方式、会话徽标与嵌套映射，全部一致。

## 涉及工作树

- 新增：`src/lib/i18n/ui-copy/{account-workbench,automation-api-keys,team-spaces,saved-workflows-workbench,workflow-sync-panel}.ts`。
- 修改：`src/features/account/{account-workbench,automation-api-keys,team-spaces}.tsx`、`src/features/workflows/{saved-workflows-workbench,workflow-sync-panel}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、`docs/development-progress.md`、本交接与[开发历史归档](development-history.md)。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动原样保留，不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript 逐字对比、`pnpm i18n:check`、定向单元/组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm registry:check`、`pnpm build`（CI 测试环境构建，随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、生产 Chromium 定向 E2E（account-session、automation-api、team-spaces、saved-workflows、workflow-sync 与 saved workflow 键盘无障碍）及离线 PWA 定向测试（`creates and reloads a saved workflow offline`）均通过。
- 收口：待本次文档更新后复跑 `docs:check` 与 `format:check`，并等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：账号与工作流工作台文案已迁入 L2 `ui-copy` bundle；主页任务分组、账号生命周期确认短语与工具输出标签等剩余内联双语文案仍待后续分段盘点并迁移，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：盘点并迁移剩余内联双语文案（如主页任务分组、账号生命周期确认短语与工具输出标签），在分层约束下确定 bundle 归属，扩展并保留旧扫描直至清零；不改变文案、DOM 或行为。
