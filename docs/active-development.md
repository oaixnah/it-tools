# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                              |
| -------- | ----------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-06 Worker 执行框架统一完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | 全仓框架层（非工具模块）                                                            |
| 当前任务 | WP-06 已完成实现、单测与交付验证；下一交付 WP-08 PWA 预缓存与预算单一来源           |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）    |
| 基线提交 | `main` `5b9fa65`（2026-12-16）；短期分支 `refactor/wp-06-worker-runtime`            |

## 目标与验收

- 目标：在 `src/lib/workers/` 统一 Worker 协议、执行器、handler 注册助手与清单；消除 Worker 对 feature 反向导入并收拢手写 `new Worker(` 模板，保持行为与 PWA 缓存策略。
- 验收：Worker 入口自注册 handler 且只引用 L0/L1/运行时；原 feature 协议与执行器保留兼容重导出；构建脚本与一致性测试改读清单；按需 Worker 顺序与 PWA 缓存集合不变，架构白名单移除全部 WP-06 例外。

## 本次完成

- 新增 `src/lib/workers/`：`protocol.ts` 定义请求/响应/进度信封；`handler.ts` 提供 `registerWorkerHandler`、`self.onmessage`、`postProgress` 与保留 transferables 一参/两参差异的 `postResponse`；`executor.ts` 提供 `executeWorkerTask` 与兼容 `createWorkerToolExecutor`，按清单解析 URL/超时/标签并保留取消、超时、终止、进度、错误码/文案/路径与错误映射；`manifest.mjs`/`manifest.d.mts` 冻结 Worker profile（名称、源码、URL、超时、标签、PWA 关键/按需、handler）并派生源清单与按需 URL 顺序。
- 27 个 `src/workers/*.worker.ts` 改为自注册 handler，仅导入 `src/lib/workers`、`src/lib/shared` 与 `src/lib/tools/<domain>` 纯逻辑/协议；保留 `reflect-metadata`、tiktoken 初始化、文件与证书特殊路径及全部算法、负载协议、超时、进度和错误文本。
- 领域 Worker 协议迁至 `src/lib/tools/{pki,codegen,data-diff,data-format,delimited-data,expression,schema,tabular,text}/worker-protocol.ts`；`src/features/tools/pki-worker-protocol.ts` 与各 `worker-messages.ts` 保留兼容重导出；原 `worker-tool-executor.ts` 保留协议类型与 `createWorkerToolExecutor` 重导出。
- 手写 `new Worker(` 模板收拢到 `executeWorkerTask`，仅 `src/lib/workers/executor.ts` 创建 Worker；保留各工具原有初始/完成进度、超时值或拒绝/映射、transfer 数组与空数组语义、取消与错误路径/回退文案。
- `scripts/build-workers.mjs` 改从 `listWorkerSources()` 读取清单并按源文件基名输出，esbuild 配置与 wasm 拷贝不变；`src/lib/pwa/config.ts` 拆为 `offline-config.ts` 与 `on-demand-assets.ts` 兼容门面，按需 Worker URL 由 `listOnDemandWorkerUrls()` 派生且资产前缀/顺序不变，Service Worker 与客户端只引用轻量配置以避免清单打入预缓存。
- 一致性测试改为校验清单源/URL、PWA 分类、按需顺序与 handler 自注册；`config/architecture-rules.json` 删除全部 WP-06 例外，仅保留其他工作包测试例外。
- 未改算法、负载协议、超时值、进度文案、错误码/信息/路径、Worker 名或工种、PWA 缓存策略/预算、工具/UI/隐私/离线集合或部署；未新增依赖或修复单工具缺陷。

## 涉及工作树

- 新增：`src/lib/workers/{protocol,executor,handler}.ts` 及对应测试、`manifest.mjs`/`manifest.d.mts` 及测试；9 个领域 `worker-protocol.ts`；`src/lib/pwa/{offline-config,on-demand-assets}.ts`。
- 修改：27 个 `src/workers/*.worker.ts`、各工具 Worker 执行器与 `worker-messages.ts`、`worker-tool-executor.ts`、`scripts/build-workers.mjs`、`src/lib/pwa/config.ts`、SW/manifest/offline shell/provider 导入路径、`src/lib/tools/registration-consistency.test.ts`、`config/architecture-rules.json`、本交接与进度/历史文档、`.opencode/skills/it-tools-delivery/SKILL.md`。
- 无依赖锁文件改动；`next-env.d.ts` 构建机械替换不提交。

## 验证

- 已通过：`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm registry:check`、`pnpm test:unit`、`pnpm test:component`、`pnpm workers:build`、`pnpm build`。
- 生产构建 PWA 报告 entries/bytes 均为 target（数值只读 `.next/pwa-budget-report.json`）；按需 Worker 集合与顺序、预缓存策略未变。
- 已通过：`pnpm verify:module`（含上述快速检查、部署/迁移检查、生产构建与完整生产 PWA 套件，Chromium 通过、移动端按策略跳过）与定向 Chromium E2E（覆盖 Hash/HMAC、SRI、AES-GCM、签名/证书、JWS、正则/文本/格式化、压缩、Markdown、JSON Schema、图片、PDF、条码、归档与 Tokenizer 等 Worker 工具族）。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- Worker 入口只能依赖 L0、L1 纯逻辑/协议与 `src/lib/workers/**`；不得恢复对 `src/features/**` 的导入，清单与 handler 必须自洽，新增 Worker 先登记清单再实现入口。
- 原有 Worker 名称、工种、负载协议、超时值、进度文案、错误码/文案/路径与 transfer 语义均已锁定；后续工作包不得在框架重构中顺手更改。
- 原 feature 协议文件、`worker-messages.ts`、`worker-tool-executor.ts`、`src/lib/pwa/config.ts` 与领域协议兼容重导出至少保留一个发布周期。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外。PWA 缓存策略、按需集合、预算阈值与离线工具集合不变，不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-06 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-08 PWA 预缓存与预算单一来源：让预缓存计划从目录、Worker 清单与配置在构建期派生，预算报告读取结构化清单并保留 `.next/pwa-budget-report.json`，过渡期交叉校验构建后 Service Worker 的 URL 集合，确认后移除正则解析；保持离线集合、预算阈值、缓存匹配/更新策略与语言行为不变，并更新 `docs/pwa-offline-architecture.md`。
