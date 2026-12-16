---
name: it-tools-release
description: Use when preparing or verifying a release candidate, deployment, regional promotion, PWA budget, or external release evidence in the it-tools repo (发布、部署、区域晋级、release:report、verify-external、PWA 预算). Enforces same-SHA evidence and No-Go on missing evidence.
---

# IT Tools 发布与证据

## 硬规则

- 本地通过 ≠ 发布 Go。机器结论最多为 `eligible-for-final-manual-go-no-go`，Go/No-Go 由人工发布负责人签署。
- PR 流程与分支保护规则以 `AGENTS.md` 为准：不从本地直接修改或推送 `main`，发布证据采集也在短期分支通过 PR 交付，合并后删除该分支。
- 所有证据必须绑定同一个完整 40 位 SHA。
- 缺少远端 CI、分支保护、真实区域、人工无障碍/隐私或 5–8 名试用证据时保持 No-Go。
- PR 的 SBOM/漏洞扫描 artifact 只是构建证据，不是 registry digest、签名或发布证据。
- 中国大陆区失败关闭：不借用国际区反馈、身份、支付、同步供应商或境外签名服务，不跨区转发。
- 不记录密钥、Token、用户输入、完整 HAR 或未脱敏截图。

## 本地链路

1. 确认工作树干净；只允许 `next-env.d.ts` 的机械替换，以 `release:report` 报告为准。
2. `pnpm deployment:check`
3. `pnpm migrations:check`，生成 `.next/migration-ledger-report.json`。
4. `pnpm build`，生成 `.next/pwa-budget-report.json`。
5. `pnpm release:report`，读取部署/PWA 报告并写入 `.next/release-candidate-report.json`。
6. `pnpm release:prepare-external`，生成同 SHA 的 pending 模板，故意保持 No-Go。
7. 采集期间可反复运行 `pnpm release:status-external` 查看五组门槛的首个缺口。
8. 按 `docs/external-release-evidence.md` 填写脱敏 JSON。
9. 设置 `GITHUB_TOKEN`（或 `GH_TOKEN`）后运行 `pnpm release:verify-external`；结构校验和 GitHub API 复核全部一致时才输出 `eligible-for-final-manual-go-no-go`。
10. 区域：`pnpm deployment:plan` → 两区各自用 `REGIONAL_SMOKE_PLAN` 运行 `pnpm deployment:smoke`，生成 staging 报告 → `pnpm deployment:verify-promotion`。
11. 供应链：两区在区域本地 runner 运行 `Regional supply chain`，下载 SBOM/Trivy/证据 artifact，运行 `pnpm supply-chain:verify -- --global-evidence <global.json> --cn-evidence <cn.json>`；结论最多为 `eligible-for-registry-manual-approval`。
12. 安全演练：`pnpm migrations:check` → `pnpm security:prepare-drill` → 填写两区 CSP/代理/internal/迁移回滚证据 → `pnpm security:verify-drill -- --evidence <json>`；结论最多为 `eligible-for-staging-security-manual-approval`。
13. 区域证据齐备后重跑 `pnpm release:verify-external`。

## 区域边界

- `global` 与 `cn` 使用独立域名、独立 Bearer 密钥、独立报告；任一区域失败不能用另一区域成功替代。
- staging smoke 必须使用同一部署计划并输出 `evidenceMode: "staging"`；CI/localhost 的 `ci-local` 报告不能进入晋级。
- 镜像供应链必须绑定不可变 digest；`global` 使用 GitHub OIDC keyless，`cn` 使用区域本地 cosign 密钥和区域本地 Trivy 数据库镜像。
- `cn` 可以在反馈、账号、支付等服务端能力关闭时发布纯本地工具，但不能配置境外供应商。
- HMAC 轮换保留 91 天/8 天窗口，旧 Key 成功调用后升级；详见 `docs/adr/2026-08-02-regional-hmac-rotation.md`。

## 必须阅读

- `docs/release-index.md`：发布、部署和外部证据的唯一入口与文档所有者。
- `docs/release-readiness-checklist.md`：同一候选 SHA 的完整 Go/No-Go 清单。
- `docs/external-release-evidence.md`：外部证据 JSON 字段与失败关闭规则。
- `docs/adr/2026-08-02-regional-deployment-readiness.md`：双区域部署与预检。
- `docs/adr/2026-08-02-regional-hmac-rotation.md`：密钥轮换窗口。
- `docs/database-migrations.md`：迁移台账、apply/baseline 与回滚演练。
- `docs/staging-security-evidence.md`：staging CSP、代理、internal ACL 与迁移回滚证据字段和失败关闭。
- `deploy/README.md`：区域构建、供应链工作流、digest/SBOM/扫描/签名证据和晋级计划。
- `docs/pwa-offline-architecture.md`：离线壳与缓存预算；数字以构建报告为准。

## 证据强度

- `release:report` 只证明仓库自动化契约和构建指标；不证明真实镜像 digest、区域探针、人工检查或用户试用。
- PR CI 的 `quality` 通过 `pnpm verify:ci` 执行单源质量序列，显式检出 `pull_request.head.sha`，候选报告和 artifact 名称绑定该提交；人工仍应核对报告 `candidate.commit` 与 PR 头 SHA 一致。
- `verify-external` 在结构校验后调用 GitHub API 复核 PR 头 SHA、Actions run ID/状态/工作流/提交、后继提交 diff 和分支保护；缺少 `GITHUB_TOKEN`/`GH_TOKEN` 或 API 证据不一致时失败关闭。Token 只从环境变量读取；API 复核仍不能替代人工 Go/No-Go。
- `supply-chain:verify` 只校验两区脱敏证据的结构和同一 SHA，不重新访问 registry 或 Sigstore；真实签名验证由区域 runner 中的 cosign 退出码保证，人工仍需批准 digest 和扫描结果。
- `security:verify-drill` 只校验两区脱敏证据、同一 SHA 和当前迁移台账，不访问 staging、代理、Turnstile、数据库或备份；真实观察、apply 与恢复仍由有权限环境执行并人工批准。
- CI 的 Chromium E2E 在显式生产构建后运行；`test:e2e:pwa` 也使用生产构建。本地开发服务器结果不得表述为 CI 或生产验证。
- PWA 预算：target/warning 不阻断；warning 触发模块治理；hard 才阻断构建。阈值只读 `config/pwa-budget.json`。

## 当前环境限制

- 先检查 `gh auth status`、`docker info`、`git remote -v`；没有凭据或 Docker 时不要伪造远端或镜像证据。
- 真实 staging、域名、digest、独立密钥必须由有权限的环境提供。

## 收尾

- 按 `AGENTS.md` 的 PR 流程在短期分支提交并创建 PR；等待必需检查并交由仓库所有者确认合并，合并后删除短期分支。
- 更新 `docs/active-development.md` 和 `docs/development-progress.md` 中的发布状态；未通过就保持「候选/No-Go」。
- 一个发布或治理任务一个提交；不混入业务改动。
- 最终回复列出：候选 SHA、通过项、缺失项、结论（No-Go 或 eligible）、未执行项与 PR 链接。
