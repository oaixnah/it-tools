# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                             |
| -------- | -------------------------------------------------- |
| 状态     | 维护优化 P0/P1/P2-1 本地完成；P2-4a–d 本地切片完成 |
| 当前模块 | 开发与维护模式优化                                 |
| 当前任务 | P2-3 smoke 语义统一；真实远端/区域证据继续阻塞     |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target    |
| 基线提交 | `d194a47`（本次任务起点）；代码基线 `7ff064c`      |
| 开始日期 | 2026-11-09                                         |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P2-1：新增 `src/lib/deployment/github-evidence.mjs` 与类型声明；`release:verify-external` 在结构校验后调用 GitHub API 复核 PR 头 SHA、Actions run ID/状态/结论/工作流/事件/提交、后继提交 compare 的 docs-only 变更和 `main`/`codex/dev` 分支保护；缺少 `GITHUB_TOKEN`/`GH_TOKEN` 时失败关闭，报告只追加脱敏 `githubVerification`。
- P2-1 测试：新增 `github-evidence.test.ts`，覆盖假 run ID、错 SHA、失败 run、伪造 URL、缺保护、错 PR 头、后继应用改动、compare 截断、401/403；外部证据回归通过。
- P2-4a–d（前序）：安全头/report-only CSP、受控代理 IP、internal ACL/限流、迁移台账与 apply 入口；详细证据见 progress/history。
- 文档：更新外部证据、发布清单、release 技能、优化计划与 progress/history/交接。

## 涉及工作树

- `src/lib/deployment/github-evidence.mjs`、`.d.mts`、`github-evidence.test.ts`、`external-release-evidence.mjs`/`.d.mts`。
- `scripts/verify-external-release-evidence.mjs`、`docs/external-release-evidence.md`、`docs/release-readiness-checklist.md`、`.opencode/skills/it-tools-release/SKILL.md`。
- `docs/development-optimization-plan.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`。

## 验证

- `pnpm exec vitest run --project=unit src/lib/deployment/github-evidence.test.ts src/lib/deployment/external-release-evidence.test.ts`：29 项通过。
- `pnpm verify:quick` 通过：lint、format、unit 249 文件 2,443 项、component 159 文件 711 项、`docs:check`（registry 128；PWA 只读报告）。
- 未执行真实 GitHub API 成功验收：本机无 Token、`gh` 与远端权限；负向/仿真是本次证据边界。

## 风险与锁定边界

- P2-1 只完成本地可验证复核逻辑；真实 PR/run/分支保护证据仍需有权限环境，不得把 mock 测试写成真实发布证据。
- `release:verify-external` 现在缺少 Token 即失败关闭；`release:status-external` 仍是无 API 的结构状态报告。
- 未改工具业务逻辑、隐私语义、资源上限、注册表、离线工具集合或服务端开关默认值。
- P0-3 需要 GitHub 权限和一次真实 PR 运行；P2-2 需要镜像 registry；P2-4e 需要 staging、数据库备份和区域权限；均保持阻塞。

## 下一任务目标

推进 P2-3：为 smoke/晋级证据增加 staging 与 ci-local 标记，要求 `deployment:verify-promotion` 和 `release:verify-external` 拒绝 localhost/CI 证据混入真实区域晋级；补测试与文档，再回到 P2-1 的真实证据采集。
