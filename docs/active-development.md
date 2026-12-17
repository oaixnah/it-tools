# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（DevOps 配置卫生四工具文案分段）完成本地实现与验证并等待 PR 审查；无阻塞   |
| 当前模块 | DevOps 配置卫生四工具（Env Inspector、Dockerfile Analyzer、Docker Compose Analyzer、Kubernetes Manifest Analyzer） |
| 当前任务 | WP-11 工具文案分段已完成；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                                |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                   |
| 基线提交 | `main` `7f0b9ed`（2026-12-17）；短期分支 `refactor/wp-11-i18n-tool-copy`                                           |

## 目标与验收

- 目标：在 WP-11 框架分段基础上，将 DevOps 配置卫生四工具的内联双语 UI 与诊断文案迁入 L2 集中文案 bundle，并继续减少内联双语条件；全部文案逐字不变。
- 验收：四个工具 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；组件从集中 getter 取值，删除本地 `diagnosticCopy`/`copyFor`；迁移前后文案经逐字对比一致；旧内联双语 AST 扫描保留以拦截尚未迁移的代码。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{env-inspector,dockerfile-analyzer,docker-compose-analyzer,kubernetes-manifest-analyzer}.ts`：以 `LocalizedCopy` 与 `localizedCopy` 导出每工具的 `*CopyBundle`、`*CopyFor(locale)` 与 `*DiagnosticCopyFor(locale)`，UI 键与诊断码映射逐字来自原组件内联对象。
- `env-inspector.tsx`、`dockerfile-analyzer.tsx`、`docker-compose-analyzer.tsx` 与 `kubernetes-manifest-analyzer.tsx` 删除本地 `diagnosticCopy`/`copyFor`，改从 `@/lib/i18n/tool-copy/<tool>` 获取文案；诊断查找改用本地化后的 `diagnosticCopy[item.code]`，DOM、交互、脱敏与行为不变。
- 扩展 `bilingual-consistency.test.ts`：`src/lib/i18n/tool-copy/` 纳入集中文案所有权并从旧扫描排除，新增四个工具 bundle 的叶键对齐/非空/en 无中文检查；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 AST 对比确认四个工具的全部 UI 与诊断文案与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{env-inspector,dockerfile-analyzer,docker-compose-analyzer,kubernetes-manifest-analyzer}.ts`。
- 修改：`src/features/tools/{env-inspector/env-inspector,dockerfile-analyzer/dockerfile-analyzer,docker-compose-analyzer/docker-compose-analyzer,kubernetes-manifest-analyzer/kubernetes-manifest-analyzer}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、四工具组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`、四个 analyzer 的定向 Chromium E2E 均通过；PWA 状态只读 `.next/pwa-budget-report.json`；临时 AST 逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成 DevOps 配置卫生四工具文案所有权；其余工具模块与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
