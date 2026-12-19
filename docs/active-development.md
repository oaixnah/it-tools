# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（Web API 剩余三工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | Web API 剩余三工具（HTTP Request Builder、cURL Request Converter、Request Code Generator）                      |
| 当前任务 | WP-11 Web API 三工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案迁移） |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                |
| 基线提交 | `main` `251cac0`（2026-12-18）；短期分支 `refactor/wp-11-i18n-web-api-copy`                                     |

## 目标与验收

- 目标：将 HTTP Request Builder、cURL Request Converter 与 Request Code Generator 的内联双语 UI 与中英文错误提示迁入 L2 集中文案 bundle；删除组件内本地 `copyFor` 与 `localizedError` 字面量；全部用户可见文案逐字不变。
- 验收：三个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；三个组件改从集中 getter 取值；`localizedError` 对 zh/en 都读取集中 `*ErrorCopyFor(locale)`，保留原错误码/路径/消息匹配顺序与 `request-code-generator` 的 `repeated` 判断；动态上限 `tooLargeUrl`（`{maximum}`）、`tooLargeRequest`/`tooLarge`（`{maximumKiB}`）通过 `formatLocalizedCopy` 还原逐字输出；三工具均无英文早返，继续按原分支输出对应中英文集中错误文案；渲染、状态、历史、严格文本、复制、下载、Worker/DOM 与隐私边界保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{http-request-builder,curl-request-converter,request-code-generator}.ts`：均以 `LocalizedCopy` 与 `localizedCopy` 导出 `{ ui, errors }` bundle、`*CopyBundle`、`*CopyFor(locale)` 与 `*ErrorCopyFor(locale)`；全部 UI 文案与中英文错误提示逐字来自原组件内联 `copyFor` 与 `localizedError`；上限文案保存为 `{maximum}`/`{maximumKiB}` 占位模板。
- 三个组件删除本地 `copyFor` 与 `localizedError` 字面量；`localizedError` 读取集中错误 getter，保留 `LIMIT_EXCEEDED` 的 URL/请求分支、method/url/headers/body/target 路径与 `repeated` 判断顺序，并通过 `formatLocalizedCopy` 结合 `maximumRequestUrlBytes` 与 `maximumHttpRequestBytes / 1024` 还原动态上限文本；`OrderedEditor` 的 `copy` 类型改为集中 UI 类型。
- 扩展 `bilingual-consistency.test.ts` 导入并检查三个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认三个工具全部 zh/en UI 文案、错误字段、模板输出、错误分支映射与 en UI/错误副本非空且无中文，与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{http-request-builder,curl-request-converter,request-code-generator}.ts`。
- 修改：`src/features/tools/{http-request-builder/http-request-builder,curl-request-converter/curl-request-converter,request-code-generator/request-code-generator}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript AST 逐字对比、`pnpm i18n:check`、三工具组件测试与 `bilingual-consistency.test.ts` 及 Web API 目录契约测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、临时 Playwright 配置在独立端口运行覆盖三工具主流程、键盘无障碍与编辑器历史的 10 项定向 Chromium E2E、三工具冷启动离线壳 PWA E2E（临时配置已删除，`AGENTS.md` 受管块保持原 18 行）。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：Web API 分类全部工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
