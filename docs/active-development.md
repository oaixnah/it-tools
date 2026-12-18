# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（编码与解码五工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 编码与解码五工具（Base Encoder、Mail Encoding、URL Encoder、Punycode Converter、Text Escape）                 |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余编码与解码工具及页面内联双语文案迁移） |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                              |
| 基线提交 | `main` `324694d`（2026-12-18）；短期分支 `refactor/wp-11-i18n-encoding-decoding-copy`                         |

## 目标与验收

- 目标：将 Base Encoder、Mail Encoding、URL Encoder、Punycode Converter 与 Text Escape 的内联双语 UI、文件读取 toast、URL 键/值 aria 模板与 Punycode 标签计数模板迁入 L2 集中文案 bundle，删除组件内本地 `zh` 条件；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；URL Encoder 的 `keyLabel`/`valueLabel` 与 Punycode Converter 的 `labelCount` 通过 `formatLocalizedCopy` 输出与迁移前完全一致；固定格式标签、示例内容、Worker 错误、严格文本导入、编辑历史、复制/下载/取消与文件覆盖行为保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{base-encoder,mail-encoding,url-encoder,punycode-converter,text-escape}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en 的 `{ ui }` bundle 并导出 `*CopyBundle` 与对应 getter；URL Encoder 的 `keyLabel`/`valueLabel` 以 `{index}` 模板保存，Punycode Converter 的 `labelCount` 以 `{count}` 模板保存。
- 五个组件删除本地 `zh` 条件与内联双语文案，改读集中 getter；URL Encoder 的键/值 aria 与 Punycode 历史详情通过 `formatLocalizedCopy` 保留原数值与空格格式；Base/Mail 的文件读取 toast、URL/Punycode/Text Escape 的严格文本导入目标与覆盖流程继续复用既有共享行为。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与旧源码对比确认五个组件全部内联双语对（含动态模板输出）与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{base-encoder,mail-encoding,url-encoder,punycode-converter,text-escape}.ts`。
- 修改：`src/features/tools/{base-encoder/base-encoder,mail-encoding/mail-encoding,url-encoder/url-encoder,punycode-converter/punycode-converter,text-escape/text-escape}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、受影响组件测试与编码历史契约测试、`pnpm lint`、`pnpm architecture:check`、`pnpm format:check`、覆盖五工具主流程/严格文本导入覆盖/编辑历史与键盘无障碍的 10 项定向 Chromium E2E、`pnpm verify:quick`（含 `docs:check`）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）及临时逐字对比均通过。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成编码与解码分类前五个工具文案所有权，其余编码与解码工具（JOSE Inspector、Binary Serialization、Compression）、其他分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：优先迁移编码与解码剩余三工具（JOSE Inspector、Binary Serialization、Compression）文案，再按 3–5 个相关工具或页面分组迁入其余内联双语文案并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
