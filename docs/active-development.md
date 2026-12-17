# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（证书与 PKI 五工具文案分段）完成本地实现与验证并准备 PR；无阻塞                        |
| 当前模块 | 证书与 PKI 五工具（Certificate Inspector、CSR Inspector、CSR Generator、PEM/DER Converter、Self-Signed Certificate Generator） |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余工具与页面内联双语文案迁移）                            |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                               |
| 基线提交 | `main` `114aa32`（2026-12-18）；短期分支 `refactor/wp-11-i18n-pki-copy`                                                        |

## 目标与验收

- 目标：将 Certificate Inspector、CSR Inspector、CSR Generator、PEM/DER Converter 与 Self-Signed Certificate Generator 的内联双语 UI、发现/错误文案及对象/角色标签迁入 L2 集中文案 bundle，删除本地 `copyFor`、发现文案对象、`localizedError`/`localizeError` 字面量与 PEM 映射；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；两个 Inspector 保留英文早返、发现动态模板回退值与 `CANCELLED`/超时/Worker/限制/空输入/特定消息分支顺序，指纹复制 aria-label 前缀经 `copyPrefix` 保持原“复制”/“Copy”；两个 Generator 保留英文早返、原错误路径匹配顺序及 `fallback` 对 `error.message` 的动态拼接；PEM/DER Converter 保留 `artifactHint`、加密私钥、PKCS#1/SEC1、single PEM 分支及 artifacts/roles 映射；迁移前后文案逐字对比一致；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{certificate-inspector,csr-inspector,csr-generator,pem-der-converter,self-signed-certificate-generator}.ts`：每个模块以 `LocalizedCopy` 保存 zh/en bundle，导出 `*CopyBundle` 与对应 getter；两个 Inspector 为 `{ ui, findings, errors }`，PEM/DER Converter 为 `{ ui, artifacts, roles, errors }`，两个 Generator 为 `{ ui, errors }`；发现动态文案以占位模板与 `formatLocalizedCopy` 保留原数值与默认回退。
- 五个组件删除本地 `copyFor`、发现文案表、`localizedError`/`localizeError` 字面量与 PEM 本地映射；组件文案、发现文案、错误提示与文件 toast 改读集中 getter，英文早返、原错误码/路径/消息匹配顺序、`CANCELLED` 处理、动态 fallback 与 `copyPrefix` 行为保持不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript 转译与旧源码对比确认五个工具全部 zh/en UI、发现与动态模板、错误分支、文件 toast 及 PEM artifacts/roles 与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{certificate-inspector,csr-inspector,csr-generator,pem-der-converter,self-signed-certificate-generator}.ts`。
- 修改：`src/features/tools/{certificate-inspector/certificate-inspector,csr-inspector/csr-inspector,csr-generator/csr-generator,pem-der-converter/pem-der-converter,self-signed-certificate-generator/self-signed-certificate-generator}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：`pnpm i18n:check`、五个受影响组件与五个 Worker 执行器测试、`pnpm verify:quick`（含 lint、`format:check`、architecture、unit/component 与 `docs:check`）、覆盖五工具主流程的定向 Chromium E2E、`pnpm build`（PWA 状态只读 `.next/pwa-budget-report.json`，entries/bytes target）及临时逐字对比均通过。
- 待确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：本次完成证书与 PKI 分类五工具文案所有权，其余分类工具、共享 helper 与自定义页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具或页面分组，把剩余内联双语文案迁入各自 L2 bundle，并扩展一致性检查覆盖；保留旧扫描直至清零，不改变文案、DOM 或行为。
