# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                  |
| -------- | ----------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-02 验证与 CI 单源对齐完成；无阻塞                  |
| 当前模块 | 全仓框架层（非工具模块）                                                |
| 当前任务 | WP-02 已完成并等待 PR 审查；下一交付 WP-07 工具组合统一                 |
| PWA 累计 | 基线未变；当前条目与字节只读 `.next/pwa-budget-report.json`（构建生成） |
| 基线提交 | `main` `6001f54`（2026-12-16）；短期分支 `refactor/wp-02-verify-ci`     |

## 本次完成

- `scripts/verify-local.mjs` 新增 `ci` 模式：lint、format:check、docs:check、architecture:check、test:coverage、build、deployment:check、migrations:check、release:report；`package.json` 新增 `verify:ci`。
- `.github/workflows/ci.yml` 的 `quality` 作业改为调用 `pnpm verify:ci`，作业名、必需检查名、artifact 上传、第二次生产构建与 `test:e2e:chromium` 保持不变；CI 首次纳入 `docs:check`。
- `scripts/report-release-candidate.mjs` 的 CI 契约改为校验 workflow 调用 `verify:ci` 且 `verify-local` 的 `ci` 序列与固定顺序一致，防止单源漂移；新增回归断言覆盖该序列。
- README、`AGENTS.md`、三个项目技能与发布/迁移文档同步单源入口说明；未改生产代码、工具行为、文案、PWA 缓存/预算、隐私、部署策略、覆盖率阈值或分支保护。

## 涉及工作树

- 修改：`scripts/verify-local.mjs`、`package.json`、`.github/workflows/ci.yml`、`scripts/report-release-candidate.mjs`、`src/lib/deployment/release-candidate-runtime.test.ts`。
- 修改：`README.md`、`AGENTS.md`、`.opencode/skills/it-tools-delivery/SKILL.md`、`.opencode/skills/it-tools-maintenance/SKILL.md`、`.opencode/skills/it-tools-release/SKILL.md`、`docs/release-readiness-checklist.md`、`docs/database-migrations.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：`node scripts/verify-local.mjs ci --dry-run`（9 步命令与 CI 对齐）、`pnpm lint`、`pnpm format:check`、`pnpm docs:check`、`pnpm architecture:check`、`pnpm test:coverage`、`pnpm build`、`pnpm deployment:check`、`pnpm migrations:check`、dirty `release:report` 演练、`pnpm verify:quick`（测试计数以命令输出为准，不手抄）。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)`；CI `quality` 实际运行 `pnpm verify:ci` 与 Chromium E2E。
- 未运行完整 PWA/跨浏览器套件：本包仅调整验证入口、CI 调用与文档，未改运行时或离线契约。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 存量架构例外由后续工作包递减（WP-04 服务端、WP-05 路由测试、WP-06 Worker、WP-03/WP-14 注册表）；不得删检查、放宽规则或新增无 ADR 例外。
- 验证单源以 `scripts/verify-local.mjs` 为准：后续 CI 修改应更新 `ci` 模式与 `report-release-candidate` 契约，不改必需检查名、覆盖率阈值、PWA/镜像作业或分支保护。
- P2 边界项保持未修复：E2EE 同步快照、CSV/TSV 负数值导出、TOML 日期、Compose 插值卷和 OTP 冒号等；框架重构期间不混入单工具修复。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 待 WP-02 PR 必需检查通过且仓库所有者确认合并后，从 `main` 新建短期分支实施 M0 下一工作包 WP-07 工具组合统一（在线工具页与离线壳共享 `ToolHost`，保持 Provider 顺序、DOM、SSR 与文案不变），随后按方案推进 WP-12、WP-03 等。
