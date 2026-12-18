# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（编码与解码剩余三工具文案分段）完成本地实现与验证并准备 PR；无阻塞 |
| 当前模块 | 编码与解码剩余三工具（JOSE Inspector、Binary Serialization、Compression）                                  |
| 当前任务 | WP-11 三工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案迁移）    |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                           |
| 基线提交 | `main` `c41f161`（2026-12-18）；短期分支 `refactor/wp-11-i18n-encoding-decoding-remaining`                 |

## 目标与验收

- 目标：将 JOSE Inspector、Binary Serialization 与 Compression 的内联双语 UI、校验/读取错误、文件读取 toast、输入输出标签与动态模板迁入 L2 集中文案 bundle，删除组件内本地 `zh` 条件；全部用户可见文案逐字不变。
- 验收：三个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；三个组件改从集中 getter 取值；JOSE 的分离载荷/加密内容摘要与验签计数、Compression 的节省比例与编码输入/压缩数据标签、Binary Serialization 的虚拟路径/Schema 来源与编码输入标签通过 `formatLocalizedCopy` 输出与迁移前完全一致；固定技术标签、严格文本导入、编辑历史、草稿/预设恢复、Worker 执行、复制/下载/取消与文件覆盖行为保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{jose-inspector,binary-serialization,compression}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en 的 `{ ui }` bundle 并导出 `*CopyBundle` 与对应 getter；动态文案以 `{bytes}`、`{valid}`/`{invalid}`/`{unresolved}`、`{percent}`、`{index}`、`{encoding}` 模板保存。
- 三个组件删除本地 `zh` 条件与全部内联双语文案，改读集中 getter；JOSE 的 `payloadText` 改为接收集中 copy，Compression 的 `ratioLabel` 改为接收 copy 并用 `formatLocalizedCopy` 保留原百分比格式，Binary Serialization 的虚拟路径/Schema 来源与编码输入标签使用模板保留原数值与空格格式。
- JOSE Inspector 保留 JWT/JWS/JWE、Header、Claims、算法/序列化、JWK/JWKS 与 PEM 等固定技术标签、严格文本导入与导入后持久化暂停、密钥仅在内存与 Worker 内存在、Worker 取消、下载固定名与脱敏历史边界；Binary Serialization 保留编码/解码/检查操作、多 Schema 选择与取消、Protobuf import 提示与动态编辑历史；Compression 保留格式标签、Brotli 规格/等级范围、文件模式、非 UTF-8 提示、压缩变大警告与结果下载行为。
- 扩展 `bilingual-consistency.test.ts` 导入并检查三个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认三个组件全部内联双语条件对与迁移前逐字一致，动态模板占位符与输出格式保持一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{jose-inspector,binary-serialization,compression}.ts`。
- 修改：`src/features/tools/{jose-inspector/jose-inspector,binary-serialization/binary-serialization,compression/compression-workbench}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、三工具组件测试（19 项）、`pnpm lint`、`pnpm architecture:check`、`pnpm format:check`、`pnpm docs:check`、`pnpm verify:quick`（全量 unit/component）、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、覆盖三工具主流程/严格文本导入覆盖/编辑历史/草稿与历史持久化/隐私与键盘无障碍的 14 项定向 Chromium E2E 及临时逐字对比均通过。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：编码与解码分类工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
