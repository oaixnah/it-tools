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
6. 验证链：`package.json` scripts 与 `.github/workflows/*.yml` 是否覆盖 lint、format、docs、architecture、unit、component、coverage、build、E2E、PWA、release；PR CI `quality` 是否通过 `verify:ci` 调用单源序列，聚合入口 `pnpm verify:quick` 等是否存在且可运行。
7. 安全/隐私：新增 API、第三方脚本或日志；`rg -n "console\\.log|fetch\\(|https?://" src/app/api src/lib`（排除生成代码字符串）；检查 CSP、限流、密钥轮换。
8. 输出：按「文档漂移 / 验证缺口 / 维护风险 / 建议动作」分组，附文件路径与行号；不要直接改历史归档。

## 巡检节奏

- 每周：状态、交接页、数字事实、验证链和安全面巡检；输出一页记录，不写入 progress。
- 每月：依赖与安全复盘、PWA 条目/字节趋势、失败与跳过测试审查；摘要归档到 history。
- 每模块：3–5 个相关工具后执行模块治理，覆盖 PWA、bundle、registry、共享代码和移动端。
- 每季度：发布就绪复核，覆盖 CI、分支保护、区域、人工无障碍/隐私和试用；记录 Go/No-Go 结论。

## 数字基线

- 不手抄数字：工具数读 `src/lib/tools/registry.ts`，PWA 读 `.next/pwa-budget-report.json`，测试数读命令输出。
- 旧快照只用于追溯：`docs/pwa-offline-architecture.md` 等历史数字必须标注为当时决策，不作为当前值。
- 当前状态与风险以 `docs/development-progress.md` 为准；历史基线见 `docs/development-history.md`。

## 边界

- 按 `AGENTS.md` 的 PR 流程交付巡检修复：从 `main` 创建短期分支，通过 PR 合并后删除分支，不直接修改 `main`。
- 不修改业务代码、不重写历史、不伪造证据。
- 发现未跟踪用户文件（如 `.DS_Store`）时保留并报告，不读取、不暂存。
- 需要产品决策的改动先提出选项，不直接实施。
