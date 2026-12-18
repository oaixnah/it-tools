# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（图片与设计剩余 SVG 三工具文案分段）完成本地实现与验证并准备 PR；无阻塞 |
| 当前模块 | 图片与设计剩余 SVG 三工具（SVG Converter、SVG Formatter & Minifier、SVG Sanitizer）                             |
| 当前任务 | WP-11 SVG 三工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案迁移）     |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                |
| 基线提交 | `main` `47b442e`（2026-12-18）；短期分支 `refactor/wp-11-i18n-svg-tools-copy`                                   |

## 目标与验收

- 目标：将 SVG Converter、SVG Formatter & Minifier 与 SVG Sanitizer 的内联双语 UI 与中文错误提示迁入 L2 集中文案 bundle；删除组件内本地 `copyFor` 与 `localizedError` 字面量；全部用户可见文案逐字不变。
- 验收：三个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；三个组件改从集中 getter 取值；SVG Sanitizer 的 `showing` 以 `{visible}`/`{maximum}` 模板结合原诊断常量通过 `viewCopy` 与 `formatLocalizedCopy` 还原逐字一致的动态文本；三个 `localizedError` 保留英文早返 `error.message` 与原错误码/路径匹配顺序，中文返回集中错误文案；严格文本导入、decode 内部错误、固定技术标签、Worker/DOM、状态、复制、下载、预览与安全边界保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{svg-converter,svg-formatter-minifier,svg-sanitizer}.ts`：均以 `LocalizedCopy` 与 `localizedCopy` 导出 `{ ui, errors }` bundle、`*CopyBundle`、`*CopyFor(locale)` 与 `*ErrorCopyFor(locale)`；全部 UI 文案与中文错误提示逐字来自原组件内联 `copyFor` 与 `localizedError`；en 错误副本补齐用于双语一致性且无中文，运行时英文保持早返原始 `error.message`。
- SVG Sanitizer 将 `showing` 保存为 `{visible}`/`{maximum}` 模板并在组件本地 `viewCopy` 通过 `formatLocalizedCopy` 结合 `maximumVisibleDiagnostics` 与 `maximumSvgDiagnostics` 还原；SVG Converter 与 SVG Formatter & Minifier 直接读取集中 UI getter。
- 三个组件删除本地 `copyFor` 与 `localizedError` 字面量；`localizedError` 保留英文早返与原匹配顺序（Converter 的宽度/高度/尺寸/超时/输出/根与默认分支，Formatter 的 `mode`/`root` 与默认分支，Sanitizer 的 `LIMIT_EXCEEDED`/`root` 与默认分支）。
- 扩展 `bilingual-consistency.test.ts` 导入并检查三个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认三个工具全部 zh/en UI 文案、`showing` 模板、错误分支与 en 错误副本非空且无中文，与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{svg-converter,svg-formatter-minifier,svg-sanitizer}.ts`。
- 修改：`src/features/tools/{svg-converter/svg-converter,svg-formatter-minifier/svg-formatter-minifier,svg-sanitizer/svg-sanitizer}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript AST 逐字对比、`pnpm i18n:check`（7 项）、三工具组件测试与 `bilingual-consistency.test.ts`、图像/设计目录契约测试（5 文件 27 项）、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、临时 Playwright 配置在独立端口运行覆盖三工具主流程与键盘无障碍的 6 项定向 Chromium E2E、三工具冷启动离线壳 PWA E2E（临时配置已删除，`next-env.d.ts` 与 `AGENTS.md` 受管块已恢复）。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：图片与设计分类全部工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
