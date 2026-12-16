# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                        |
| -------- | ----------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-12 配置单一来源与 deployment 脚本分层完成；无阻塞        |
| 当前模块 | 全仓框架层（非工具模块）                                                      |
| 当前任务 | WP-12 已完成并等待 PR 审查；下一交付 WP-03 Registry 拆分为 Catalog 与派生索引 |
| PWA 累计 | 基线未变；当前条目与字节只读 `.next/pwa-budget-report.json`（构建生成）       |
| 基线提交 | `main` `8f8777e`（2026-12-16）；短期分支 `refactor/wp-12-config-source`       |

## 本次完成

- `src/lib/deployment/runtime-contract.mjs` 以 `config/deployment-regions.json` 为区域与功能开关规范源，并导出反馈、身份、账单、删除作业供应商及受保护密钥/cn 禁选清单；`src/lib/auth/config.ts` 与 `src/lib/deployment-readiness/config.ts` 改为引用契约，删除重复区域与供应商数组。
- 新增 `scripts/check-deployment-config.mjs` 接入 `deployment:check`：校验 config/runtime 派生物、`.env.example` 与 `deploy/*.runtime.example` 的区域/开关/供应商键、readiness 源码开关引用，以及 CI/full-browser 构建环境键、区域矩阵、容器和供应链工作流构建参数/运行环境键；新增正负向契约测试。
- 仅脚本与测试使用的证据模块及测试由 `src/lib/deployment/` 迁至 `scripts/deployment/`，`src/lib/deployment/` 只保留运行时契约三文件；调用脚本、测试与 `vitest.config.mts` unit include 已同步。
- `Dockerfile` 构建校验改读区域配置，runner 复制 `config/deployment-regions.json` 供运行时契约导入；`.dockerignore`、`scripts/check-deployment-contract.mjs` 断言同步更新；`deploy/README.md` 补充配置检查说明。

## 涉及工作树

- 新增：`scripts/check-deployment-config.mjs`、`scripts/deployment/`。
- 修改：`Dockerfile`、`package.json`、`vitest.config.mts`、`src/lib/deployment/runtime-contract.{mjs,d.mts,test.ts}`、`src/lib/auth/config.ts`、`src/lib/deployment-readiness/config.ts`、部署脚本与调用方 `scripts/*.mjs`、`deploy/README.md`、本交接与进度/历史文档。
- 迁移：`src/lib/deployment/{artifact-plan,external-release-evidence,github-evidence,promotion-evidence,regional-smoke,staging-security-evidence,supply-chain-evidence}` 及对应测试、`release-candidate-runtime.test.ts` 迁至 `scripts/deployment/`。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：`pnpm deployment:check`、`pnpm migrations:check`、`pnpm verify:delivery`（含 lint、format:check、architecture:check、docs:check、test:unit、test:component、生产构建、部署与迁移检查）、相关定向单元测试、`pnpm lint`、`pnpm format:check`、`pnpm docs:check`。
- 生产构建 PWA 报告 entries/bytes 均为 target；当前数值只读 `.next/pwa-budget-report.json`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。
- 未运行完整 PWA/浏览器套件：本工作包仅收敛配置来源与脚本分层，未改 PWA 缓存、部署策略或用户流程。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 存量架构例外由后续工作包递减；不得删检查、放宽规则或新增无 ADR 例外；证据模块留在 `scripts/deployment/`，仅运行时契约保留在 `src/lib/deployment/`。
- 区域、开关与供应商的规范源是 `config/deployment-regions.json` 与运行时契约；新增或修改区域、开关、供应商或工作流环境键必须同步更新 `scripts/check-deployment-config.mjs` 校验和测试，不得在示例、readiness 或工作流复制独立清单。
- 验证单源以 `scripts/verify-local.mjs` 为准；不改必需检查名、覆盖率阈值、PWA/镜像作业或分支保护。
- P2 边界项保持未修复：E2EE 同步快照、CSV/TSV 负数值导出、TOML 日期、Compose 插值卷和 OTP 冒号等；框架重构期间不混入单工具修复。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 待 WP-12 PR 必需检查通过且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-03 Registry 拆分为 Catalog 与派生索引，再按方案 M0–M4 顺序推进其余工作包。
