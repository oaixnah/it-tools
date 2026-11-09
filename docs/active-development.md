# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                          |
| -------- | --------------------------------------------------------------- |
| 状态     | P2-4e staging 安全演练证据契约完成；P2-4f 真实 staging 演练阻塞 |
| 当前模块 | 开发与维护模式优化                                              |
| 当前任务 | P2-4e 本地切片已收口；下一任务评估优化计划收口                  |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target                 |
| 基线提交 | `f9711b8`（P2-4e 起点）；代码基线 `7ff064c`                     |
| 开始日期 | 2026-11-09                                                      |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P2-4e：新增 `staging-security-evidence.mjs`，校验两区 CSP report-only 观察、受控代理 IP、internal ACL/限流和迁移 dry-run/apply/restore。
- 证据绑定当前完整 SHA 与 `migrations/*.sql` 最新校验和；`global` 要求 Turnstile/反馈覆盖，`cn` 将对应字段固定为 `null`。
- 新增 `security:prepare-drill`、`security:verify-drill`；`release:report` 锁定两个脚本入口。
- 新增 `docs/staging-security-evidence.md`，并同步发布索引、候选清单、迁移台账、部署手册和 release 技能。
- 结论固定为 `eligible-for-staging-security-manual-approval`；不切换 CSP enforce，不并入外部证据 JSON。

## 涉及工作树

- `src/lib/deployment/staging-security-evidence.mjs`、`.d.mts`、`.test.ts`。
- `scripts/prepare-staging-security-evidence.mjs`、`scripts/verify-staging-security-evidence.mjs`、`package.json`、`scripts/report-release-candidate.mjs`。
- `docs/staging-security-evidence.md`、`docs/release-index.md`、`docs/release-readiness-checklist.md`、`docs/database-migrations.md`、`docs/external-release-evidence.md`、`docs/development-optimization-plan.md`、`deploy/README.md`、`.opencode/skills/it-tools-release/SKILL.md`。

## 验证

- 定向 `staging-security-evidence.test.ts`：10 项通过。
- `pnpm verify:quick`：通过（unit 251 文件 2,473 项；component 159 文件 711 项）。
- `pnpm verify:delivery`：通过（276 页构建；迁移台账 7 文件；PWA 51 条、11,805,503 字节 target）。
- 提交后失败关闭演练：`security:prepare-drill` 生成 pending 模板；`security:verify-drill` 以 `CSP_NOT_OBSERVED` 退出 1，未生成 gate report。

## 风险与锁定边界

- P2-4f 未执行真实 staging CSP 观察、代理头验证、数据库 apply/恢复或区域权限采集。
- P0-3e、P2-1 真实远端证据、P2-2b 真实 registry/digest/签名证据仍阻塞。
- 未改运行时业务逻辑、CSP 默认模式、功能开关、PWA 集合或服务端默认值。

## 下一任务目标

评估优化计划收口与归档；真实 staging 安全演练和远端/区域证据继续由有权限环境采集。
