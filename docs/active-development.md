# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                           |
| -------- | -------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-03 Registry 拆分为 Catalog 与派生索引完成；无阻塞           |
| 当前模块 | 全仓框架层（非工具模块）                                                         |
| 当前任务 | WP-03 已完成并等待 PR 审查；下一交付 WP-04 共享内核与跨层去耦                    |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成） |
| 基线提交 | `main` `7bb5912`（2026-12-16）；短期分支 `refactor/wp-03-registry-catalog`       |

## 本次完成

- 新增 `src/lib/tools/catalog/`：定义助手、工作区端口助手、分类元数据、13 个分类数据模块、显式隐私变体和推荐映射；`index.ts` 按原有全局顺序组合 `toolRegistry` 与 `toolCategories`。
- `src/lib/tools/registry.ts` 缩为兼容门面，保留全部原有导出名、类型、查询函数与输出；`getToolPrivacyCopy` 迁至 `privacy-copy.ts`，用 `catalog/privacy.ts` 的显式变体替代 slug 特判，前后完整导出与输出快照比对一致。
- 派生数据归位：图标名由 `src/lib/tools/icons.ts` 导出且 `types.ts` 保留类型重导出；启动分组迁至 `launcher-groups.ts`；内容推荐映射迁至 `catalog/recommendation-tools.ts`；PWA 离线工具集合从目录工具能力派生。
- 新增只读 `src/lib/shared/generated/tool-slugs.json` 供后续工作包使用，由 `catalog/catalog.test.ts` 校验顺序、唯一性、分类归属、隐私变体、推荐映射和离线派生；`scripts/check-doc-metrics.mjs` 改从该清单计数。
- `registry.test.ts` 的逐工具断言按分类拆至 `src/lib/tools/catalog/*.test.ts`，全局断言保留在 `registry.test.ts`；`registry:check` 纳入 `src/lib/tools/catalog`。
- 未改任何工具名称、描述、关键词、SEO、相关工具、端口、能力、隐私文案、离线集合或运行时依赖。

## 涉及工作树

- 新增：`src/lib/tools/catalog/`、`src/lib/tools/{icons,launcher-groups,privacy-copy}.ts`、`src/lib/shared/generated/tool-slugs.json`。
- 修改：`src/lib/tools/{registry.ts,registry.test.ts,types.ts,content-recommendation.ts,registration-consistency.test.ts}`、`src/components/layout/{tool-icon.tsx,tool-launcher.tsx,tool-launcher.test.ts}`、`src/lib/pwa/config.ts`、`package.json`、`scripts/check-doc-metrics.mjs`、本交接与进度/历史文档。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：`pnpm registry:check`（15 文件、114 项）、`pnpm test:unit`、`pnpm i18n:check`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm docs:check`、`pnpm build`（276 页）、`pnpm verify:quick`。
- 生产构建 PWA 报告 entries/bytes 均为 target；当前数值只读 `.next/pwa-budget-report.json`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。
- 未运行完整 PWA/浏览器套件：本工作包未改用户流程、离线集合或缓存策略，PWA 仅以生产构建报告核对预算。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 目录数据权威来源是 `src/lib/tools/catalog/`；`src/lib/tools/registry.ts` 必须继续作为兼容门面存在且被 `docs:check` 引用，至少保留一个发布周期，不得把工具声明数据搬回门面。
- 派生数据只从目录定义和能力派生，不复制独立清单；新增工具或分类必须保持 `catalog.test.ts` 与只读 slug 清单同步。
- 架构白名单只减不增；分类测试不导入 feature/UI；不得删检查、放宽规则或新增无 ADR 例外。
- PWA 预算与部署策略不变：不调阈值、不删离线工具、不把单工具 P2 修复混入框架工作包；`getToolPrivacyCopy` 仍假设 local 执行模式，首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 待 WP-03 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-04 共享内核与跨层去耦：建立 `src/lib/shared/**` 纯原语并迁移 `security`、`feedback`、`automation-api` 与 `pro/contracts.ts` 的共享逻辑，原工具模块保留同名重导出，`feedback` 改用 `tool-slugs.json` 只读数据，删除对应 WP-01 白名单例外；验证 `pnpm test:unit`、`pnpm architecture:check`、`pnpm verify:delivery`、`pnpm lint`。
