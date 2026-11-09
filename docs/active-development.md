# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                        |
| -------- | ------------------------------------------------------------- |
| 状态     | P2-2a 供应链证据骨架完成；P0-3 本地完成；P2-4a–d 本地切片完成 |
| 当前模块 | 开发与维护模式优化                                            |
| 当前任务 | P2-4e staging CSP/代理/迁移回滚的本地可验证准备               |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target               |
| 基线提交 | `a44edbc`（P2-2a 起点）；代码基线 `7ff064c`                   |
| 开始日期 | 2026-11-09                                                    |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P2-2a：新增供应链证据契约与 `supply-chain:verify`；校验两区不可变 digest、SBOM 哈希、Trivy 阻断严重度、global keyless identity、cn 区域本地 key fingerprint。
- P2-2a CI：PR 容器矩阵改为检出 PR 头 SHA 并上传 SPDX SBOM/Trivy artifact；新增 `Regional supply chain` dispatch 骨架，使用区域本地 runner、独立 environment/registry 和推送后解析 digest。
- P2-2a 契约：`deployment:check` 与 `release:report` 锁定新工作流片段和脚本入口。
- P0-3/P2-1/P2-3/P2-4a–d（前序）：PR 头 SHA、GitHub API 复核、staging smoke 语义、安全头/代理 IP/internal ACL/迁移台账。

## 涉及工作树

- `src/lib/deployment/supply-chain-evidence.mjs`/`.d.mts`/`.test.ts`、`scripts/create-supply-chain-evidence.mjs`、`scripts/verify-supply-chain-evidence.mjs`。
- `.github/workflows/regional-container.yml`、`.github/workflows/regional-supply-chain.yml`、`config/deployment-regions.json`、`package.json`。
- `deploy/README.md`、`docs/release-index.md`、`docs/release-readiness-checklist.md`、`docs/development-optimization-plan.md`、`docs/development-progress.md`、`docs/development-history.md`、`.opencode/skills/it-tools-release/SKILL.md`。

## 验证

- `pnpm exec vitest run --project=unit src/lib/deployment/supply-chain-evidence.test.ts`：14 项通过。
- `pnpm verify:delivery`：通过（unit 250 文件 2,463 项；component 159 文件 711 项；276 页构建；PWA 51 条、11,805,503 字节 target）。
- `pnpm deployment:check`：通过，报告包含供应链策略。
- dirty `release:report` 演练：通过，工作流契约与脚本入口完整；未提交前不作为候选证据。
- `create-supply-chain-evidence` 的 global keyless 与 cn key 路径已用本地合成报告跑通。

## 风险与锁定边界

- P0-3e 未执行真实 PR 运行；P2-1 真实 PR/run/分支保护证据、P2-2b 真实 registry digest/签名、P2-4e staging/数据库备份仍阻塞。
- PR 的 SBOM/Trivy artifact 只是构建证据；不得用于 registry digest、签名或晋级结论。
- 未改工具业务逻辑、隐私语义、资源上限、注册表、离线工具集合或服务端开关默认值。

## 下一任务目标

推进 P2-4e 的本地可验证准备：为 staging CSP 观察、代理 IP 验证和迁移回滚演练补可执行清单或证据校验脚本；真实 staging、代理头、数据库备份与区域权限仍由有权限环境提供。
