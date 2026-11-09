# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                            |
| -------- | ----------------------------------------------------------------- |
| 状态     | 维护优化 P0/P1/P2-1 本地完成；P0-3 本地完成；P2-4a–d 本地切片完成 |
| 当前模块 | 开发与维护模式优化                                                |
| 当前任务 | P2-3 smoke 语义统一；P0-3e/真实远端与区域证据继续阻塞             |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target                   |
| 基线提交 | `235512b`（P0-3 起点）；代码基线 `7ff064c`                        |
| 开始日期 | 2026-11-09                                                        |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P0-3：CI 改为检出 `pull_request.head.sha`、`fetch-depth: 0`、PR concurrency；候选报告/artifact 绑定该 SHA；build 后生成部署/迁移/候选报告；Chromium E2E 在显式生产构建后运行，full-browser 同步对齐。
- P0-3 验证：三个 workflow YAML 解析通过；生产构建 276 页；定向 Chromium 6 项（feedback/security headers）通过；`deployment:check`、`migrations:check` 与 dirty `release:report` 演练通过。
- P2-1（前序）：`release:verify-external` 加入 GitHub API 复核，缺少 Token 失败关闭；真实远端证据仍待权限。
- P2-4a–d（前序）：安全头/report-only CSP、受控代理 IP、internal ACL/限流、迁移台账；详见 progress/history。

## 涉及工作树

- `.github/workflows/ci.yml`、`.github/workflows/full-browser.yml`、`.github/workflows/regional-container.yml`。
- `playwright.config.ts`、`scripts/report-release-candidate.mjs`。
- `docs/development-optimization-plan.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-history.md`、`docs/release-readiness-checklist.md`、`docs/release-index.md`、`.opencode/skills/it-tools-delivery/SKILL.md`、`.opencode/skills/it-tools-release/SKILL.md`。

## 验证

- `node` 解析三个 workflow YAML：通过。
- `pnpm build`：276 页；PWA 51 条、11,805,503 字节，target。
- `CI=1 pnpm exec playwright test --project=chromium e2e/feedback.spec.ts e2e/security-headers.spec.ts`：6 项通过，使用生产构建。
- `pnpm deployment:check && pnpm migrations:check && pnpm release:report -- --allow-dirty`：通过；工作流契约已包含 head SHA/concurrency/production build/artifact 片段。
- `pnpm verify:quick`：通过（unit 249 文件 2,443 项；component 159 文件 711 项；docs/链接校验通过）。

## 风险与锁定边界

- P0-3e 未执行真实 PR 运行；artifact 名称、PR 头 SHA 和候选报告仍需有 GitHub 权限的环境复核。
- P2-1 真实 PR/run/分支保护证据、P2-2 镜像 registry、P2-4e staging/数据库备份仍阻塞；不得把本地通过写成外部证据。
- 未改工具业务逻辑、隐私语义、资源上限、注册表、离线工具集合或服务端开关默认值。
- CI 的 Chromium E2E 使用 `next start` 读取生产构建；本地默认仍用开发服务器。

## 下一任务目标

推进 P2-3：为 smoke/晋级证据增加 staging 与 ci-local 标记，要求 `deployment:verify-promotion` 和 `release:verify-external` 拒绝 localhost/CI 证据混入真实区域晋级；补测试与文档，再回到 P0-3e、P2-1 的真实证据采集。
