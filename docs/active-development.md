# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                   |
| -------- | ---------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-08 PWA 预缓存与预算单一来源完成本地实现与验证并等待 PR 审查；无阻塞 |
| 当前模块 | 全仓框架层（非工具模块）                                                                 |
| 当前任务 | WP-08 已完成实现、单测与交付验证；下一交付 WP-09 Workspace Provider 拆分与存储统一       |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）         |
| 基线提交 | `main` `5af9c29`（2026-12-17）；短期分支 `refactor/wp-08-pwa-single-source`              |

## 目标与验收

- 目标：预缓存清单在构建期从工具目录、Worker 清单与语言/离线配置派生；预算报告改读结构化清单而不再正则解析 `sw.js`；离线路径、兜底路由与语言处理单源化，行为保持。
- 验收：构建生成 `.next/pwa-precache-manifest.json` 且 URL 集合/顺序与构建后 `sw.js` 一致；`.next/pwa-budget-report.json` 路径、schema、条目与字节与 `main` 一致；离线页 DOM、RSC 输出、文案与缓存/更新策略不变。

## 本次完成

- `src/lib/pwa/offline-config.ts` 增加 `getPwaHomeUrl`、`pwaPrecacheRuntimeAssets`、`getPwaOfflineFallbackRoutes` 与 `matchesPwaOfflineFallbackRequest`；固定预缓存条目通过 `getPwaHomeUrl` 按 locale 顺序派生并保持原导出与输出顺序兼容。
- `src/lib/workers/manifest.mjs`/`.d.mts` 增加 `listCriticalWorkerUrls()` 与 `listOnDemandWorkerUrls()`，从 Worker 清单派生 PWA 关键/按需 URL 且冻结顺序。
- 新增 `src/lib/pwa/precache-plan.ts`：`createPwaPrecachePlan` 从 locale 配置、目录离线工具、关键 Worker、运行时资产与按需资产派生固定路由、glob 与忽略项、兜底路由；`normalizePwaPrecacheUrl`/`applyPwaPrecachePlan` 规范化 glob URL 并保持固定路由顺序；`createPwaPrecacheManifest` 输出 `schemaVersion: 1` 的 `{ url, revision }` 结构化清单并拒绝重复 URL。
- `src/app/serwist/[path]/route.ts` 使用计划驱动 Serwist glob，并在 `manifestTransforms` 中规范化 URL、追加固定路由与写入 `.next/pwa-precache-manifest.json`；未改文件大小上限、缓存匹配、`skipWaiting: false`、`cleanupOutdatedCaches`、运行时缓存或更新确认策略。
- `scripts/report-pwa-budget.mjs` 删除对 `sw.js.body` 的读取与正则解析，改为校验结构化清单（schema、URL、revision、重复项均失败关闭）并保留 `.next/pwa-budget-report.json` 输出；`config/pwa-budget.json` 仅保留阈值与基线且未改数值。
- `src/app/sw.ts` 兜底条目按 locale 遍历生成并复用纯匹配函数；`src/app/offline/page.tsx` 通过 `getPwaHomeUrl` 与 locale 列表派生语言链接，页面 DOM、文案与 RSC 预渲染字节保持与基线一致。
- 新增/扩展单元测试覆盖预缓存计划、结构化清单解析与失败关闭、兜底路由/匹配、Worker 关键/按需清单与离线配置派生。
- 未改工具行为、文案、隐私策略、离线集合、预算阈值/基线/警告策略、语言列表、部署策略或运行时依赖；未修复单工具缺陷。

## 涉及工作树

- 新增：`src/lib/pwa/precache-plan.ts`、`src/lib/pwa/precache-plan.test.ts`。
- 修改：`src/lib/pwa/offline-config.ts`、`src/lib/pwa/config.test.ts`、`src/lib/pwa/budget-report.test.ts`、`src/lib/workers/manifest.mjs`、`src/lib/workers/manifest.d.mts`、`src/lib/workers/manifest.test.ts`、`src/app/serwist/[path]/route.ts`、`src/app/sw.ts`、`src/app/offline/page.tsx`、`scripts/report-pwa-budget.mjs`、`docs/pwa-offline-architecture.md`、本交接与进度/历史文档。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 改动与构建机械替换的 `next-env.d.ts` 不提交。

## 验证

- 已完成：生产构建 `pnpm build` 成功，报告与 `main` 基线相比除 `commit` 外逐字段一致，manifest URL 顺序与构建后 `sw.js` 及基线一致。
- 待本页更新后执行：`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm registry:check`、`pnpm docs:check`、`pnpm test:unit`、`pnpm test:component`、`pnpm verify:delivery`、`pnpm verify:module`、`pnpm test:e2e:pwa`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 预缓存条目只从 `src/lib/pwa/precache-plan.ts` 与 `offline-config.ts` 派生；不得在 Service Worker、报告脚本或文档恢复重复清单或对打包 `sw.js` 的正则解析。
- 不减少冷启动离线工具集合；不改预算阈值、基线、警告策略；不改缓存匹配、过期、更新确认（`skipWaiting: false`、`cleanupOutdatedCaches`、运行时缓存）；不新增语言；不改工具行为或隐私边界。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-08 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-09 Workspace Provider 拆分与存储统一：拆分工具工作区 Provider 并保留兼容门面，统一 IndexedDB 与跨标签页传输，保持数据库名、版本、仓库、记录、键与消息格式兼容，并按方案验证。
