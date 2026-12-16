# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                                |
| -------- | ------------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-01 架构基线与边界守卫完成；无阻塞                                |
| 当前模块 | 全仓框架层（非工具模块）                                                              |
| 当前任务 | WP-01 已完成并等待 PR 审查；下一交付 WP-02 验证与 CI 单源对齐                         |
| PWA 累计 | 基线未变；当前条目与字节只读 `.next/pwa-budget-report.json`（构建生成）               |
| 基线提交 | `main` `32710f3`（2026-12-16）；短期分支 `worktree-refactor-wp-01-architecture-guard` |

## 本次完成

- WP-01：新增 [ADR-0005](adr/2026-12-16-layered-architecture-boundaries.md) 固定 L0–L4 职责、允许依赖方向与关键边界决策。
- 新增 `config/architecture-rules.json` 与 `scripts/check-architecture.mjs`：用 TypeScript 编译器 API 扫描 `src` 与 `scripts` 的静态 import/export、动态 `import()` 与 `require` 字面量，解析 `@/` 和相对路径；落盘 5 条跨层规则与逐条存量例外（含 `owner`、`reason`），过期例外直接失败，白名单只减不增。
- `package.json` 新增 `architecture:check`，并接入 `scripts/verify-local.mjs` 的 `quick` 模式与 `.github/workflows/ci.yml` 的 `quality` 作业；必需检查名保持不变。
- 本次未改生产代码、工具行为、文案、注册表、Worker 实现、API 路由、PWA 缓存/预算、隐私或部署策略。

## 涉及工作树

- 新增：`scripts/check-architecture.mjs`、`config/architecture-rules.json`、`docs/adr/2026-12-16-layered-architecture-boundaries.md`。
- 修改：`package.json`、`scripts/verify-local.mjs`、`.github/workflows/ci.yml`、`docs/adr/README.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`。
- 无 `src/`、`e2e/`、`deploy/` 或依赖锁文件改动；`AGENTS.md` 的既有未提交改动保持不动。

## 验证

- 本地：`pnpm architecture:check`、`pnpm lint`、`pnpm format:check`、`pnpm docs:check`、`pnpm verify:quick` 通过（测试计数以命令输出为准，不手抄）。
- 负向自测：新增跨层导入失败、白名单过期失败、已登记例外放行均符合预期。
- 未运行生产构建、完整 PWA 或浏览器套件：本包仅新增架构守卫、CI 步骤与文档。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 存量架构例外由后续工作包递减（WP-04 服务端、WP-05 路由测试、WP-06 Worker、WP-03/WP-14 注册表）；不得删检查、放宽规则或新增无 ADR 例外。
- 架构守卫只解析静态模块路径（含动态/require 字面量），不追踪运行时拼接路径；规则误报应修规则并保持对存量精确覆盖。
- P2 边界项保持未修复：E2EE 同步快照、CSV/TSV 负数值导出、TOML 日期、Compose 插值卷和 OTP 冒号等；框架重构期间不混入单工具修复。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 待 WP-01 PR 必需检查通过且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-02：为 `scripts/verify-local.mjs` 增加 `ci` 模式（lint、format:check、architecture:check、docs:check、test:coverage、build、deployment:check、migrations:check、release:report），让 `.github/workflows/ci.yml` 的 `quality` 作业调用该模式并保留第二次构建与 `test:e2e:chromium`；验证 `node scripts/verify-local.mjs ci --dry-run`、`pnpm verify:quick` 与 PR 必需检查全绿。随后按方案 M0–M4 顺序推进 WP-07、WP-12、WP-03 等。
