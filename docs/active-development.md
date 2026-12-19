# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（页面与共享 UI 文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 页面与共享 UI 内联双语文案（feedback form、help/Pro/account/workflows 页面、共享剪贴板与工具隐私文案）      |
| 当前任务 | 本分段已完成本地实现与验证；下一交付 WP-11 后续分段，迁移账号与工作流功能工作台内联双语文案并扩展旧扫描覆盖 |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                            |
| 基线提交 | `main` `b39e8a7`（2026-12-19）；短期分支 `refactor/wp-11-i18n-page-shared-copy`                             |

## 目标与验收

- 目标：将反馈表单、帮助页、Pro 页、账号页、工作流页、共享剪贴板文案与工具隐私文案迁入 `src/lib/i18n/ui-copy/` 下的 L2 集中 bundle；删除本地内联副本与内联双语条件；全部用户可见文案、元数据、DOM 与行为逐字不变。
- 验收：七个 bundle 以 `LocalizedCopy`/`localizedCopy` 导出 `*CopyBundle` 与对应 getter；`feedback-form.tsx`、help/Pro/account/workflows 页面、`src/lib/clipboard.ts` 与 `src/lib/tools/privacy-copy.ts` 改读集中 getter；兼容导出 `copyLabels` 与旧 getter 签名保持；`bilingual-consistency.test.ts` 将 `src/lib/i18n/ui-copy/` 纳入集中文案所有权并登记七个 bundle；旧内联双语与中文 UI AST 扫描继续保留；`pro` 工具数与 help 反馈原因分支、`pro` 行模板与 help 隐私拼接逐字一致；动态反馈/错误分支、主题、cookie、语言列表、路由、元数据/SEO、隐私、离线/PWA 与部署策略不变。

## 本次完成

- 新增 `src/lib/i18n/ui-copy/{feedback-form,help-page,pro-page,account-page,workflows-page,clipboard,tool-privacy}.ts`：以 `LocalizedCopy` 与 `localizedCopy` 导出七个 `*CopyBundle` 与 `*CopyFor(locale, ...)` getter；`help-page` 与 `pro-page` 使用 `formatLocalizedCopy` 还原 `{feedbackPrivacy}` 与 `{count}` 模板；反馈表单五个分类、help 隐私原因两分支、Pro 表格与价格、工具隐私敏感级别/保留方式/工作区三分支逐字复制。
- `feedback-form.tsx`、`src/app/[locale]/{help,pro,account,workflows}/page.tsx`、`src/lib/clipboard.ts` 与 `src/lib/tools/privacy-copy.ts` 删除本地 copy/内联双语条件并改读集中 getter；`clipboard.ts` 保留 `copyLabels` 兼容导出；`help` 离线徽标、`pro` 已保存工作流按钮与页面元数据改读 bundle；所有状态、路由、表单、反馈 reason、工具目录计数与隐私逻辑保持不变。
- 扩展 `bilingual-consistency.test.ts`：`isOwnedCopySource` 包含 `src/lib/i18n/ui-copy/`，新增检查七个 bundle 的叶子键对齐、非空与 en 无中文；旧内联双语与中文 UI AST 扫描继续保留。
- 临时 Node/TypeScript 对比脚本从 `b39e8a7` 基线提取旧 copy/元数据与当前 getter 对照：149 项逐字段断言覆盖反馈两语言三原因、help 三原因与徽标、Pro 两语言多工具数、account/workflows 元数据、clipboard 与 tool privacy 全部敏感级别/保留方式/工作区分支，全部一致。

## 涉及工作树

- 新增：`src/lib/i18n/ui-copy/{feedback-form,help-page,pro-page,account-page,workflows-page,clipboard,tool-privacy}.ts`。
- 修改：`src/components/feedback/feedback-form.tsx`、`src/app/[locale]/{help,pro,account,workflows}/page.tsx`、`src/lib/clipboard.ts`、`src/lib/tools/privacy-copy.ts`、`src/lib/i18n/bilingual-consistency.test.ts`、`docs/development-progress.md`、本交接与[开发历史归档](development-history.md)。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动原样保留，不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript 逐字对比（149 项）、`pnpm i18n:check`（含新增七个 bundle 检查）、定向单元/组件测试（bilingual-consistency、clipboard、feedback-form、registry）、`pnpm registry:check`、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与 CI 测试环境构建（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、生产 Chromium 定向 E2E（feedback、account-session、saved-workflows、help/Pro、隐私与剪贴板）及离线 PWA 定向 E2E（help/Pro/workflows）均通过。
- 收口：待本次文档更新后复跑 `docs:check` 与 `format:check`，并等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：页面与共享 UI 文案已迁入 L2 `ui-copy` bundle；`src/features/account` 与 `src/features/workflows` 工作台内联双语块仍待后续分段迁移并扩展旧扫描覆盖，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：迁移 `src/features/account` 与 `src/features/workflows` 工作台内联双语文案，并扩展旧扫描覆盖；保留旧扫描直至全部清零，不改变文案、DOM 或行为。
