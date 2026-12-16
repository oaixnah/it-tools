# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                        |
| -------- | ----------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-07 工具组合统一完成；无阻塞                              |
| 当前模块 | 全仓框架层（非工具模块）                                                      |
| 当前任务 | WP-07 已完成并等待 PR 审查；下一交付 WP-12 配置单一来源与 deployment 脚本分层 |
| PWA 累计 | 基线未变；当前条目与字节只读 `.next/pwa-budget-report.json`（构建生成）       |
| 基线提交 | `main` `c6874d6`（2026-12-16）；短期分支 `refactor/wp-07-tool-host`           |

## 本次完成

- 新增 `src/components/layout/tool-host.tsx` 的 `ToolHost`，固定 `ToolWorkspaceProvider`、`ToolHistoryProvider` 与 `ToolShell` 的组合顺序；在线工具页 `src/app/[locale]/tools/[slug]/page.tsx` 与离线工具壳 `src/components/layout/offline-tool-shell.tsx` 均改为调用它。
- 在线页与离线壳仍各自负责字典获取与 `renderTool`；离线加载态、pathname 解析、`data-offline-tool-shell` 容器与 `key={tool.slug}` 的切换重置语义留在离线壳；未改 Provider 内部状态、路由、离线缓存、UI 文案、DOM、Context 顺序或 SSR 结果。
- 新增 `src/components/layout/tool-host.test.tsx` 锁定三层组合顺序与 SSR 输出；`offline-tool-shell.test.tsx` 与 Provider 工作区/历史测试保留并通过。

## 涉及工作树

- 新增：`src/components/layout/tool-host.tsx`、`src/components/layout/tool-host.test.tsx`。
- 修改：`src/app/[locale]/tools/[slug]/page.tsx`、`src/components/layout/offline-tool-shell.tsx`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：定向组件测试（`offline-tool-shell.test.tsx`、`tool-host.test.tsx`、Provider 测试）、`pnpm test:component`、`pnpm registry:check`、`pnpm verify:delivery`（含 lint、format:check、architecture:check、docs:check、test:unit、test:component、deployment:check、migrations:check 与生产构建）。
- 生产构建 PWA 报告 entries/bytes 均为 target；当前数值只读 `.next/pwa-budget-report.json`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)`。
- 未运行完整 PWA/浏览器套件：本工作包仅抽取工具组合，未改离线缓存契约；合并后按方案运行一次 `pnpm verify:module`。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 存量架构例外由后续工作包递减（WP-04 服务端、WP-05 路由测试、WP-06 Worker、WP-03/WP-14 注册表）；不得删检查、放宽规则或新增无 ADR 例外。
- 验证单源以 `scripts/verify-local.mjs` 为准：后续 CI 修改应更新 `ci` 模式与 `report-release-candidate` 契约，不改必需检查名、覆盖率阈值、PWA/镜像作业或分支保护。
- `ToolHost` 只拥有组合顺序；Provider 内部状态、离线加载/路径/字典逻辑保持原所有者，不得移入或改变 DOM/SSR 顺序。
- P2 边界项保持未修复：E2EE 同步快照、CSV/TSV 负数值导出、TOML 日期、Compose 插值卷和 OTP 冒号等；框架重构期间不混入单工具修复。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 待 WP-07 PR 必需检查通过且仓库所有者确认合并后，合并并按方案运行一次 `pnpm verify:module`；随后从 `main` 新建短期分支实施 M0 下一工作包 WP-12 配置单一来源与 deployment 脚本分层，之后按方案推进 WP-03 等其余工作包。
