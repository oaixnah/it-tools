# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                                                                  |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中（日期、数字与计算及生成器与密码学剩余五工具文案分段）完成本地实现与验证并准备 PR；无阻塞        |
| 当前模块 | 日期、数字与计算剩余两工具（SemVer、Cron）；生成器与密码学剩余三工具（Hash/HMAC、AES-GCM、SRI Integrity）                               |
| 当前任务 | WP-11 日期、数字与计算及生成器与密码学剩余五工具文案分段已完成本地实现与验证；下一交付 WP-11 后续分段（其余分类工具与页面内联双语文案） |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）                                                        |
| 基线提交 | `main` `167c2f5`（2026-12-19）；短期分支 `refactor/wp-11-i18n-calculation-crypto-copy`                                                  |

## 目标与验收

- 目标：将 SemVer、Cron、Hash/HMAC、AES-GCM 与 SRI Integrity 的内联双语 UI 与错误提示迁入 L2 集中文案 bundle；删除组件内本地 `copyFor` 与 `localizedError`/`localizeError`/`localizeItemError` 字面量；全部用户可见文案逐字不变。
- 验收：五个 bundle 的 zh/en 叶子键对齐、非空且 en 无中文；七个组件改从集中 getter 取值；SemVer、Cron、Hash/HMAC、AES-GCM、SRI Integrity 保留英文早返 `error.message`，中文读取集中错误副本并保持原错误码/路径/消息匹配顺序；SemVer 的 `{field}`/`{maximum}`、Cron 的 `{index}`/`{field}`/`{maximum}`/`{minimum}`、Hash/HMAC 与 SRI 批量的 `{maximum}`/`{name}`/`{count}`/`{suffix}`/`{values}`、AES-GCM 的 `{message}` 通过 `formatLocalizedCopy` 还原逐字输出；两个批量组件先展开 `commonNonImageFileBatchCopy(locale)` 再合并工具 `batch` 文案并恢复各自动态字段与 `localizeItemError` 分支；渲染、状态、历史、严格文本、复制、下载、Worker/DOM 与隐私边界保持不变；旧内联双语 AST 扫描继续保留。

## 本次完成

- 新增 `src/lib/i18n/tool-copy/{semver,cron,hash-hmac,aes-gcm,sri-integrity}.ts`：均以 `LocalizedCopy` 与 `localizedCopy` 导出 `*CopyBundle`、`*CopyFor(locale)` 与 `*ErrorCopyFor(locale)`；SemVer 含嵌套 `modes`，Cron 含 `execution` 模板与字段标签映射，Hash/HMAC 与 SRI Integrity 另含 `batch`/`batchErrors` 与对应 `*BatchCopyFor(locale)`/`*BatchErrorCopyFor(locale)`，AES-GCM 含认证失败、UTF-8、IV/Tag/Key 长度与 `limitExceeded`/`fallback` 模板；全部 UI 文案与中英文错误提示逐字来自原组件内联 `copyFor` 与本地化错误函数。
- 七个组件删除本地 `copyFor` 与本地化错误字面量，改读集中 UI/错误 getter：`semver-workbench.tsx`、`cron-workbench.tsx`、`hash-hmac.tsx`、`aes-gcm-workbench.tsx` 与 `sri-integrity.tsx` 保留英文早返与集中错误分支；`hash-file-batch.tsx` 与 `sri-file-batch.tsx` 保留 `commonNonImageFileBatchCopy` 组合、`missing` 处理、`CANCELLED`/`LIMIT_EXCEEDED`/`fallback` 顺序及 `algorithms`/`tooMany`/`downloadItem`/`candidate` 模板输出；Cron 两处 `execution` 渲染改用 `formatLocalizedCopy`。
- 扩展 `bilingual-consistency.test.ts` 导入并检查五个新增 bundle 的叶子键对齐/非空/en 无中文；旧内联双语与中文 UI AST 扫描继续覆盖未迁移文件。
- 临时 Node/TypeScript AST 对比确认五工具全部 zh/en UI、嵌套对象、动态模板、错误字段与批量错误映射、en UI/错误副本非空且无中文，与迁移前逐字一致。

## 涉及工作树

- 新增：`src/lib/i18n/tool-copy/{semver,cron,hash-hmac,aes-gcm,sri-integrity}.ts`。
- 修改：`src/features/tools/{semver/semver-workbench,cron/cron-workbench,hash-hmac/hash-hmac,hash-hmac/hash-file-batch,aes-gcm/aes-gcm-workbench,sri-integrity/sri-integrity,sri-integrity/sri-file-batch}.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动不提交。

## 验证

- 已完成：Prettier 格式化、临时 Node/TypeScript AST 逐字对比、`pnpm i18n:check`、五工具受影响组件测试与 `bilingual-consistency.test.ts` 及对应目录契约/单元测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build`（随后恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 保持 target）、临时 Playwright 配置在独立端口运行覆盖注册表路由、五工具主流程与键盘无障碍的定向 Chromium E2E、五个场景的冷启动离线壳 PWA E2E（临时配置已删除，`AGENTS.md` 受管块保持原样）。
- 收口：待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 为分段迁移：日期、数字与计算及生成器与密码学两个分类全部工具专属文案已迁入 L2 bundle；其余分类工具、共享 helper 与页面内联双语块仍在后续分段迁入各自 bundle，旧一致性扫描不得提前删除。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续分段不得改文案或用户可见行为，且不得绕过一致性检查。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支继续 WP-11 后续分段：按 3–5 个相关工具分组迁入其余分类工具与共享 helper 文案，再迁移页面内联双语块并扩展一致性检查；保留旧扫描直至清零，不改变文案、DOM 或行为。
