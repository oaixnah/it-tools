# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（生成器与密码学五工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 生成器与密码学五工具（Secure Generator、OTP Workbench、Password Strength、Key Pair Workbench、Digital Signature） |
| 当前任务 | WP-11 五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案迁移）           |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                  |
| 基线提交 | `main` `6371779`（2026-12-18）；短期分支 `refactor/wp-11-i18n-crypto-tools-copy`                                  |

## 目标与验收

- 目标：将 Secure Generator、OTP Workbench、Password Strength、Key Pair Workbench 与 Digital Signature 的内联双语 UI、错误提示、OTP 警告、Password Strength 格式化 helper 与格式单位、Digital Signature 证书 findings 文案迁入 L2 集中文案 bundle；删除组件内本地 `copyFor`、错误/警告字面量与 findings 映射；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；五个组件改从集中 getter 取值；Secure Generator 熵与助记词数量错误、OTP 忽略参数警告、Password Strength 字符上限与时长格式、Key Pair fallback 与 Digital Signature 到期天数/RSA 位宽/fallback 模板通过 `formatLocalizedCopy` 输出与迁移前逐字一致；错误匹配条件/分支顺序、英文早返、二维码生成失败提示、证书 findings 全部分支、复制/下载/取消、DOM 与键盘无障碍行为保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{secure-generator,otp-workbench,password-strength,key-pair-workbench,digital-signature}.ts`：均以 `LocalizedCopy` 与 `localizedCopy` 导出 `*CopyBundle` 与对应 getter。Secure Generator 与 Key Pair Workbench 为 `{ ui, errors }`；OTP Workbench 为 `{ ui, warnings, errors }` 并纳入二维码生成失败文案与 `issuerMismatch`/`unsupportedParameters` 警告；Password Strength 为 `{ ui, format, errors }` 并保存 `scoreLabels`、`scenarios`、`patterns`、`warnings`、`suggestions` 映射及无限/数百年/不到一秒/时长单位格式；Digital Signature 为 `{ ui, findings, errors }` 并保存 `algorithmNames` 与全部证书 finding code 文案。
- 动态字面量以模板保存：Secure Generator `entropy` `{bits}` 与 `wordCount` `{minimum}`/`{maximum}`；OTP `unsupportedParameters` `{parameters}`；Password Strength `limitExceeded` `{maximum}`；Key Pair fallback `{message}`；Digital Signature `EXPIRING_SOON` `{days}`、`WEAK_RSA_KEY` `{bits}` 与 fallback `{message}`，均由 `formatLocalizedCopy` 结合原常量格式化；英文错误值补齐用于双语完备而运行时英文仍早返 `error.message`。
- 五个组件删除本地 `copyFor` 与内联文案，改读集中 getter；`localizedError`/`localizeError` 保留英文早返与错误码/路径/消息匹配顺序，OTP `localizedWarning` 保留 Issuer 与 Unsupported parameters 匹配顺序，Password Strength `formatNumber`/`formatDuration` 改读 format getter 并保留中文分支与英文单复数逻辑，Digital Signature `certificateFindingText` 改读 findings 并保留全 code 分支；操作、结果报告、复制/下载/预设/历史/交接与隐私边界保持不变。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认五个工具全部 zh/en UI 文案、动态模板、格式化 helper、警告、错误分支与证书 findings 输出和迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{secure-generator,otp-workbench,password-strength,key-pair-workbench,digital-signature}.ts`。
- 修改：`src/features/tools/{secure-generator/secure-generator,otp-workbench/otp-workbench,password-strength/password-strength,key-pair-workbench/key-pair-workbench,digital-signature/digital-signature}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：Prettier 格式化、`pnpm i18n:check`、五工具组件测试与 `bilingual-consistency.test.ts`、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、覆盖五工具主流程/隐私/交接的定向 Chromium E2E，以及临时逐字对比均通过。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：生成器与密码学五工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
