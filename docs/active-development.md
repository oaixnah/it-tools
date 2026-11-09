# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                 |
| -------- | ---------------------------------------------------------------------- |
| 状态     | 维护优化 P0/P1/P2-1/P2-3 本地完成；P0-3 本地完成；P2-4a–d 本地切片完成 |
| 当前模块 | 开发与维护模式优化                                                     |
| 当前任务 | P2-2 供应链与 P2-4e 演练的本地准备；真实远端/区域证据继续阻塞          |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target                        |
| 基线提交 | `98edb9f`（P2-3 起点）；代码基线 `7ff064c`                             |
| 开始日期 | 2026-11-09                                                             |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P2-3：`regional-smoke` 增加 `evidenceMode`；HTTPS staging 必须携带同一部署计划并匹配 origin，loopback/CI 固定为 `ci-local`；`deployment:verify-promotion` 和 `release:verify-external` 拒绝非 staging。
- P2-3 CI：区域容器 workflow 生成 CI 部署计划，用 `REGIONAL_SMOKE_PLAN` 运行 smoke，artifact 同时保存计划和报告；staging 命令文档已更新。
- P0-3（前序）：CI 检出 PR 头 SHA、concurrency、生产 E2E 构建、build 后报告与 SHA artifact；真实 PR 运行记为 P0-3e。
- P2-1（前序）：`release:verify-external` 加入 GitHub API 复核，缺少 Token 失败关闭。
- P2-4a–d（前序）：安全头/report-only CSP、受控代理 IP、internal ACL/限流、迁移台账。

## 涉及工作树

- `src/lib/deployment/regional-smoke.mjs`/`.d.mts`/`regional-smoke.test.ts`、`promotion-evidence.mjs`/`.d.mts`/`promotion-evidence.test.ts`、`external-release-evidence.mjs`/`external-release-evidence.test.ts`。
- `scripts/smoke-regional-deployment.mjs`、`scripts/check-deployment-contract.mjs`、`scripts/report-release-candidate.mjs`。
- `.github/workflows/regional-container.yml`、`deploy/README.md`、`docs/adr/2026-08-02-regional-deployment-readiness.md`。
- `docs/external-release-evidence.md`、`docs/release-readiness-checklist.md`、`docs/release-index.md`、`docs/development-optimization-plan.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`、`.opencode/skills/it-tools-release/SKILL.md`。

## 验证

- `pnpm exec vitest run --project=unit src/lib/deployment`：11 文件 78 项通过。
- 本地 CI 计划 smoke：生成部署计划、loopback smoke 报告 `evidenceMode=ci-local`、13 条路径通过。
- `pnpm deployment:check`：通过；工作流契约已包含 CI 计划与 `REGIONAL_SMOKE_PLAN`。
- `pnpm build`：276 页；PWA 51 条、11,805,503 字节，target。
- `pnpm verify:quick`：通过（unit 249 文件 2,449 项；component 159 文件 711 项；docs/链接校验通过）。

## 风险与锁定边界

- P0-3e 未执行真实 PR 运行；P2-1 真实 PR/run/分支保护证据、P2-2 镜像 registry、P2-4e staging/数据库备份仍阻塞。
- staging smoke 现在必须有同一部署计划；CI 之外的本地 loopback 报告只能是 `ci-local`，不得用于晋级。
- 未改工具业务逻辑、隐私语义、资源上限、注册表、离线工具集合或服务端开关默认值。

## 下一任务目标

推进 P2-2 与 P2-4e 的本地可验证准备：为区域容器补 SBOM/漏洞扫描/签名与 digest 工作流骨架，并为 staging CSP/代理/迁移回滚补可执行清单或脚本；真实 registry、staging 和备份证据仍由有权限环境提供。
