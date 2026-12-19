# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（剩余主页、账号与工具输出文案分段）完成本地实现与验证并准备 PR；无阻塞 |
| 当前模块 | 主页任务分组、账号生命周期确认短语、Markdown/Text 输出标签与 URL 检查器错误分隔符                              |
| 当前任务 | 本分段已完成本地实现与验证；等待 PR 必需检查与仓库所有者确认合并                                               |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                               |
| 基线提交 | `main` `7f64e4d`（2026-12-19）；短期分支 `refactor/wp-11-i18n-launcher-account-output-copy`                    |

## 目标与验收

- 目标：将剩余非 owned copy 的内联双语文案迁入 L2 `ui-copy`/`tool-copy` 集中 bundle；消费者删除内联双语副本与条件；全部用户可见文案、DOM 与行为逐字不变。
- 验收：新增 `launcher-groups` 与 `account-confirmations` UI bundle；扩展 `markdown-workbench`、`text-statistics` 与 `url-inspector` 工具 bundle 并以 `LocalizedCopy`/`localizedCopy`、`formatLocalizedCopy` 导出 `*CopyBundle` 与 getter；`homeTaskGroups` 六组标题、描述、顺序与工具 slug 保持不变，账号重置与删除确认短语离线/在线校验保持原值；Markdown 脚注与返回标签、文本报告六项标签/阅读时间单位/频率标题、URL 错误分隔符逐字保持；`bilingual-consistency.test.ts` 登记新增 UI bundle 并保留旧内联双语与中文 UI AST 扫描；catalog 注册表声明、工具示例输入与日期/数字/复数/搜索索引等非文案 locale 条件保留；状态、路由、cookie、语言列表、元数据/SEO、隐私、离线/PWA 与部署策略不变。

## 本次完成

- 新增 `src/lib/i18n/ui-copy/{launcher-groups,account-confirmations}.ts`：六组主页任务标题/描述与两个账号确认短语逐字迁入；`launcher-groups` 保留 `homeTaskGroups` 对外双语对象形状与工具顺序，`contracts.ts` 保留 `resetSyncKeyConfirmation`/`deleteAccountConfirmation` 导出名与精确值。
- 扩展既有工具 bundle：`markdown-workbench` 增加 `output`（脚注、返回正文）；`text-statistics` 增加 `report`（六项标签、`{seconds}` 时长模板与频率标题）；`url-inspector` 增加 `errorSeparator`；`src/lib/tools/markdown/transform.ts`、`src/lib/tools/text/transform.ts` 与 `url-inspector.tsx` 改读集中 getter 并删除内联 `locale === "zh"` 文案条件。
- 扩展 `bilingual-consistency.test.ts` 的 UI bundle 登记；新增账号确认短语、中文 Markdown 脚注渲染与中英文本报告标签/单位回归测试；临时 Node/TypeScript 脚本以 `7f64e4d` 基线核对分组对象、确认常量、输出格式、脚注标签与分隔符，全部一致。

## 涉及工作树

- 新增：`src/lib/i18n/ui-copy/{launcher-groups,account-confirmations}.ts`。
- 修改：`src/lib/tools/launcher-groups.ts`、`src/lib/account-lifecycle/contracts.ts`、`src/lib/i18n/tool-copy/{markdown-workbench,text-statistics,url-inspector}.ts`、`src/lib/tools/{markdown,text}/transform.ts`、`src/features/tools/url-inspector/url-inspector.tsx`、相关单测、`src/lib/i18n/bilingual-consistency.test.ts`、`docs/development-progress.md`、本交接与[开发历史归档](development-history.md)。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动原样保留，不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript 基线逐字对比、`pnpm i18n:check`、定向单元/组件测试、`pnpm lint`、`pnpm architecture:check`（无规则或例外改动）、`pnpm format:check`、`pnpm verify:quick`、`pnpm registry:check`、类型检查确认改动文件无错误、`pnpm build`（CI 测试环境构建，随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）及生产 Chromium 定向 E2E（主页任务卡、账号同步密钥重置确认、Markdown、文本统计与 URL 检查器）均通过。
- 收口：待本次文档更新后复跑 `docs:check` 与 `format:check`，并等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本轮已迁入剩余主页任务分组、账号确认短语与工具输出标签等内联双语块；catalog 声明、示例输入与非文案 locale 逻辑继续保留，旧一致性扫描不得提前删除，后续分段复核扫描与收口边界。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：复核旧内联双语扫描与剩余中文 UI 扫描是否可收口、盘点是否仍有遗漏文案并确定下一交付，继续在分层约束下保持全部文案、DOM 与行为逐字不变。
