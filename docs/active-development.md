# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                           |
| -------- | -------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-05 服务端平台内核完成本地验证并等待 PR 审查；无阻塞         |
| 当前模块 | 全仓框架层（非工具模块）                                                         |
| 当前任务 | WP-05 已完成实现、单测与交付验证；下一交付 WP-06 Worker 执行框架统一             |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成） |
| 基线提交 | `main` `f25e5de`（2026-12-16）；短期分支 `refactor/wp-05-server-kernel`          |

## 目标与验收

- 目标：建立 `src/lib/server/**` 服务端平台内核，集中请求/响应/Origin/会话/限流/单例原语，并强制服务端边界。
- 验收：6 个业务 `http.ts` 变为薄包装，23 个 API 路由委托内核，6 处 `globalThis.itTools*Runtime` 单例使用统一工厂，路由契约测试归位 `src/app/api/**`，移除对应架构例外，同时保持全部状态码、响应体/头、Origin 策略、限流参数、会话语义与鉴权边界不变。

## 本次完成

- 新增 `src/lib/server/{request,origin,response,session,rate-limit,singleton}.ts` 及对应单元测试：JSON body 读取保留 content-type 精确/前缀、声明长度、UTF-8 字节上限与解析失败返回 null 语义；Origin 校验以参数表达现有差异并保持默认规则；响应辅助保留私有 `no-store`、`Retry-After` 与自定义响应头；会话读取复用活跃会话校验；固定窗口限流与 `globalThis` 单例工厂保留全局键、开关、null 语义及重置测试钩子。
- 6 个业务 `http.ts` 改为薄包装或复用内核；`auth/account-api.ts` 保留 `providerSessionToSnapshot` 重导出，`account-lifecycle/worker-http.ts` 与 `deployment-readiness/http.ts` 复用 `readBearerToken`。
- 23 个 `src/app/api/**/route.ts` 迁移至内核请求/响应辅助，业务状态映射、响应体、`Cache-Control`、`Retry-After`、`X-Request-ID`、`ETag`、`Idempotency-Replayed`、`X-Robots-Tag` 与错误包络保持原值。
- 6 个 `globalThis.itTools*Runtime` 单例改用 `createGlobalSingleton`；限流实现归位 `src/lib/server/rate-limit.ts`，`src/lib/security/fixed-window-rate-limit.ts` 保留兼容重导出，`internal-access.ts` 改从内核导入。
- 5 份路由契约测试移至 `src/app/api/**/routes.test.ts` 并改用 `@/lib` 导入；`config/architecture-rules.json` 移除对应 5 条 WP-05 `lib-no-ui-entry` 例外，保留其他工作包存量例外。
- 未改 Origin 策略、限流参数、会话语义、鉴权边界、状态码、响应体/头、`src/proxy.ts`、端点或服务端缺陷；未新增 schema 校验库或运行时依赖。

## 涉及工作树

- 新增：`src/lib/server/{request,origin,response,session,rate-limit,singleton}.ts` 及 `{request,origin,response,session,singleton}.test.ts`（限流测试由 `security` 迁入）。
- 修改：`src/app/api/**/route.ts`（23 个）、`src/lib/{billing,team-spaces,automation-api,account-lifecycle,workflow-sync}/http.ts`、`src/lib/deployment-readiness/http.ts`、`src/lib/auth/{server,account-api}.ts`、`src/lib/account-lifecycle/worker-http.ts`、`src/lib/security/{fixed-window-rate-limit,internal-access}.ts`、6 个领域 `runtime.ts`、5 份归位后的路由测试、`config/architecture-rules.json`、本交接与进度/历史文档。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：`pnpm test:unit`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm deployment:check`、`pnpm migrations:check`、`pnpm build`、`pnpm verify:delivery`（含上述快速检查、component、docs、部署/迁移与生产构建）。
- 定向服务端内核、路由、`http.test.ts`、`service.test.ts`、领域测试全部通过；架构检查扫描通过且仅保留其他工作包存量例外。
- 生产构建 PWA 报告 entries/bytes 均为 target；当前数值只读 `.next/pwa-budget-report.json`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。
- 未运行完整 PWA/浏览器套件：本工作包未改用户流程、离线集合或缓存策略，PWA 仅以生产构建报告核对预算。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 服务端内核保持平台边界：业务 `http.ts` 与路由可依赖 `src/lib/server/**`，不得恢复工具实现、UI 或 app 导入；新增能力优先使用内核原语。
- Origin 校验默认规则、限流窗口与参数、会话校验语义、鉴权边界、状态码、响应体和头均已锁定，后续工作包不得在框架重构中顺手改变。
- `src/lib/security/fixed-window-rate-limit.ts` 兼容重导出与 `providerSessionToSnapshot` 重导出至少保留一个发布周期。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外。
- PWA 预算与部署策略不变：不调阈值、不删离线工具、不新增运行时依赖，不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-05 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-06 Worker 执行框架统一：在 `src/lib/workers/` 建立协议、执行器、handler 注册助手与 Worker 清单，迁移 28 个 Worker 入口与 23 处手写 `new Worker(` 模板，保留算法、负载协议、超时、错误码与 PWA 缓存策略；验证 `pnpm workers:build`、`pnpm registry:check`、`pnpm test:unit`、`pnpm build`、`pnpm verify:module`、定向 Chromium E2E，并对比 `.next/pwa-budget-report.json`。
