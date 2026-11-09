---
name: it-tools-maintenance
description: Use when auditing the it-tools repository's development or maintenance model, reconciling docs with code, onboarding a maintainer, or running a periodic health check (文档漂移、接手审计、仓库健康、维护模式). Produces evidence-backed findings without rewriting business code.
---

# IT Tools 维护巡检

## 目标

在不改业务代码的前提下，找出「文档说的、代码做的、CI 验证的」三者之间的偏差，并给出可执行修复。

## 巡检顺序

1. 状态：`git status --short`、`git diff --stat`、`git log --oneline -10`、`git branch -a`。
2. 交接页：`docs/active-development.md` 的基线、HEAD、状态是否与最新提交一致；是否 ≤80 行。
3. 数字事实：
   - 工具数：`rg -c "defineTool\\(" src/lib/tools/registry.ts`，并核对注册表测试期望。
   - PWA：读 `.next/pwa-budget-report.json` 的 `current.entries/bytes/status`；没有报告时先 `pnpm build`。
   - 测试数：以实际命令输出为准，不抄旧文档。
4. 文档角色：
   - `active-development` 只放当前交接。
   - `development-progress` 只放当前快照、风险和近期路线，不应有逐工具流水。
   - `development-history` 追加式归档；允许保留历史数字，但必须标注为当时快照。
   - `product-blueprint` 只放长期范围。
   - 发布/部署文档只从 `release-index.md` 进入；Pro/区域决策在 `docs/adr/`，其他文档只链接。
5. 规则重复：同一规则是否同时出现在 `AGENTS.md`、`README.md`、`development-progress.md`；保留一处，其余链接。
6. 验证链：`package.json` scripts 与 `.github/workflows/*.yml` 是否覆盖 lint、format、unit、component、coverage、build、E2E、PWA、release；本地是否有聚合入口。
7. 安全/隐私：新增 API、第三方脚本或日志；`rg -n "console\\.log|fetch\\(|https?://" src/app/api src/lib`（排除生成代码字符串）；检查 CSP、限流、密钥轮换。
8. 输出：按「文档漂移 / 验证缺口 / 维护风险 / 建议动作」分组，附文件路径与行号；不要直接改历史归档。

## 已知基线（2026-11 接手审计）

- 注册 128 个工具；`registry.ts` 约 7.6k 行。
- `development-progress.md` 约 505 行，`development-history.md` 约 1,387 行。
- `development-progress.md` 的 PWA 字节数曾与 `.next/pwa-budget-report.json` 不一致；以报告为准。
- `docs/pwa-offline-architecture.md` 的 58 工具是 2026-07-28 决策快照，不是当前值。
- 无本地聚合验证脚本；完整链路需手跑 9+ 命令。
- CI：PR 跑 coverage/Chromium；`main`/`codex/dev` + schedule 跑完整浏览器/PWA；区域容器只在 PR/手动跑。
- 发布证据仍需真实 GitHub、区域、人工和试用，本地不能完成。

## 边界

- 不修改业务代码、不重写历史、不伪造证据。
- 发现未跟踪用户文件（如 `.DS_Store`）时保留并报告，不读取、不暂存。
- 需要产品决策的改动先提出选项，不直接实施。
