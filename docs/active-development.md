# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（Web API 四工具文案分段）完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | Web 与 API 分类四工具（HTTP Header Analyzer、Cache-Control Analyzer、CORS Analyzer、URL Inspector）       |
| 当前任务 | WP-11 Web API 四工具文案分段已完成；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）             |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                          |
| 基线提交 | `main` `aa60b45`（2026-12-17）；短期分支 `refactor/wp-11-i18n-web-api-copy`                               |

## 目标与验收

- 目标：将 HTTP Header Analyzer、Cache-Control Analyzer、CORS Analyzer 与 URL Inspector 的内联双语 UI、占位文案与中文本地化错误提示迁入 L2 集中文案 bundle，删除本地 `copyFor` 与错误字面量；全部文案逐字不变。
- 验收：四个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；四个组件改从集中 getter 取值；`tooLarge` 以 `{maximumKiB}`/`{maximumBytes}` 模板保存并在调用边界用 `formatLocalizedCopy` 结合原上限格式化；英文运行时继续直接返回原始 `error.message`，中文错误分支与 URL 错误前缀输出不变；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{http-header-analyzer,cache-control-analyzer,cors-analyzer,url-inspector}.ts`：以 `LocalizedCopy` 保存 `{ ui }` 或 `{ ui, errors }` bundle，导出 `*CopyBundle` 与 `*CopyFor`/`*ErrorCopyFor` getter；全部 UI 键、占位符与错误文案逐字来自原组件 `copyFor` 与中文错误分支。HTTP Header 的 `tooLarge` 保存为 `{maximumKiB}`，URL Inspector 的 `tooLarge` 保存为 `{maximumBytes}`，调用边界继续使用 `maximumHttpInputBytes / 1024` 与 `maximumRequestUrlBytes`；HTTP Header、Cache-Control 与 CORS 的错误英文值补齐为双语完备且无中文，英文运行时仍直接返回原始错误消息。
- `http-header-analyzer.tsx` 删除本地 `copyFor`，`copy` 与 `localizeError` 改读 `httpHeaderAnalyzerCopyFor`/`httpHeaderAnalyzerErrorCopyFor`，保留英文直返与中文错误码/消息分支顺序，并在组件内格式化 `tooLarge` 后传给错误本地化与恢复 effect。`cache-control-analyzer.tsx` 删除本地 `copyFor`，`DecisionCard` 改用 `CacheControlAnalyzerCopy`，运行期中文错误由 `cacheControlAnalyzerErrorCopyFor` 处理，恢复路径仍显示原始错误消息。`cors-analyzer.tsx` 删除本地 `copyFor`，运行期中文错误由 `corsAnalyzerErrorCopyFor` 处理，恢复路径仍显示原始错误消息。`url-inspector.tsx` 删除本地 `copyFor`，`inspectionRows`/`InspectionSection` 改用 `UrlInspectorCopy`，`localizedError` 保留前缀标点并格式化 `tooLarge` 模板。
- 扩展 `bilingual-consistency.test.ts`：导入并检查四个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 AST 对比确认四个工具全部 UI、模板与中文本地化错误文案与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{http-header-analyzer,cache-control-analyzer,cors-analyzer,url-inspector}.ts`。
- 修改：`src/features/tools/{http-header-analyzer/http-header-analyzer,cache-control-analyzer/cache-control-analyzer,cors-analyzer/cors-analyzer,url-inspector/url-inspector}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、四组受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`、四项定向 Chromium E2E 均通过；PWA 状态只读 `.next/pwa-budget-report.json`；临时 AST 逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成 Web API 四工具文案所有权；其余工具模块、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
