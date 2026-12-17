# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（二维码与条码分类剩余五工具文案分段）完成本地实现与验证并等待 PR 审查；无阻塞                                         |
| 当前模块 | 二维码与条码分类剩余五工具（Contact QR Generator、Calendar Event QR Generator、Linear Barcode Generator、Retail Barcode Generator、Matrix Barcode Generator） |
| 当前任务 | WP-11 二维码与条码分类剩余五工具文案分段已完成；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                                                     |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                                              |
| 基线提交 | `main` `232a1f8`（2026-12-17）；短期分支 `refactor/wp-11-i18n-qr-barcode-remaining-copy`                                                                      |

## 目标与验收

- 目标：将 Contact QR Generator、Calendar Event QR Generator、Linear Barcode Generator、Retail Barcode Generator 与 Matrix Barcode Generator 的内联双语 UI、错误提示与动态上限文案迁入 L2 集中文案 bundle，删除本地 `copyFor` 与语言分支；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；联系/日历二维码边距与线性/零售/矩阵条码缩放、边距上限以 `{minimum}`/`{maximum}` 模板保存，矩阵提示与内容上限以 `{maximum}` 模板保存，并在调用边界用 `formatLocalizedCopy` 保留原数值；错误路径/错误码匹配顺序与 DOM 交互保持不变；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{contact-qr-generator,calendar-event-qr-generator,linear-barcode-generator,retail-barcode-generator,matrix-barcode-generator}.ts`：以 `LocalizedCopy` 保存 zh/en 的 `{ ui }` bundle，导出 `*CopyBundle` 与 `*CopyFor(locale)`；全部 UI 键、标签与错误文案逐字来自原组件 `copyFor`；动态模板保留 `{minimum}`/`{maximum}` 占位符。
- 五个组件删除本地 `copyFor` 与 `localizedError` 内联字面量，组件文案改读集中 getter；`localizedError` 改读 getter，并通过 `formatLocalizedCopy` 结合原有 `minimumQrCodeMargin`/`maximumQrCodeMargin`、`minimumBarcodeScale`/`maximumBarcodeScale`、`minimumBarcodePadding`/`maximumBarcodePadding` 与 `maximumMatrixBarcodeInputBytes` 常量格式化模板，维持原错误路径、错误码与 `CANCELLED` 顺序；矩阵提示在组件内格式化，示例内容 `"Local-first 条码 🚀\nhttps://example.com/tools"` 保持原样。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 esbuild/AST 对比确认五个工具全部 UI 与错误文案（含模板占位符）与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{contact-qr-generator,calendar-event-qr-generator,linear-barcode-generator,retail-barcode-generator,matrix-barcode-generator}.ts`。
- 修改：`src/features/tools/{contact-qr-generator/contact-qr-generator,calendar-event-qr-generator/calendar-event-qr-generator,linear-barcode-generator/linear-barcode-generator,retail-barcode-generator/retail-barcode-generator,matrix-barcode-generator/matrix-barcode-generator}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、一致性与五个受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes target）、五个工具主流程与无障碍定向 Chromium E2E（10 项）均通过；临时 bundle/AST 逐字对比通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成二维码与条码分类剩余五个工具文案所有权，该分类十工具文案所有权均已迁入 L2 bundle；其余工具模块、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
