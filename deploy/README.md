# 双区域 OCI 部署运行手册

本目录把国际区（`global`）和中国大陆区（`cn`）锁定为两套独立的 Node 24 OCI 部署。两区必须从同一个完整 Git 提交分别构建镜像，但使用不同的 HTTPS 域名、本区镜像仓库、运行环境、密钥、数据面、监控和发布结论。容器平台可以是任意支持 OCI、非 root 用户、健康探针和不可变 digest 的本区容器服务；不得让大陆运行环境从国际仓库拉取镜像，也不得在失败时跨区转发流量或数据。

## 制品与配置

- `Dockerfile` 生成 Next.js standalone 镜像，以非 root `nextjs` 用户运行，并在应用启动前执行区域运行时契约。
- `config/deployment-regions.json` 是 Node 版本、端口、探针、制品策略、区域模式和功能开关的机器来源。
- `global.runtime.example` 与 `cn.runtime.example` 只包含非密钥身份和关闭状态；真实密钥必须由各区独立的密钥管理器注入，不能写入镜像、计划或 CI artifact。
- `pnpm deployment:check` 先校验区域配置、运行时契约、`.env.example`、区域运行时示例、readiness 开关引用与工作流环境键的一致性，再校验 Dockerfile、standalone 输出契约、环境模板和区域策略，并生成 `.next/deployment-contract-report.json`。
- `pnpm deployment:plan` 把同一完整提交、两个独立域名、两个本区 digest 和各自回滚 digest 固定到一个不含密钥的计划。计划默认拒绝覆盖已有文件。
- `pnpm deployment:smoke` 在已启动的区域镜像上验证 health、受保护 readiness、首页、帮助、Pro 区域状态、离线目录、Manifest 和 Service Worker，并生成不含密钥的区域报告；PR 容器矩阵会分别执行 global/cn，并把 loopback 报告标记为 `ci-local`。

## 分区构建

在国际区和大陆区各自的受控构建机上检出同一个完整 SHA，先运行仓库质量门槛，再分别构建。`NEXT_PUBLIC_TURNSTILE_SITE_KEY` 是公开构建参数，但只有国际反馈已获准启用时才传入；大陆构建必须留空。

```sh
docker build \
  --build-arg IT_TOOLS_DEPLOYMENT_REGION=global \
  --build-arg IT_TOOLS_APP_REVISION=<full-commit-sha> \
  --build-arg IT_TOOLS_CSP_MODE=report-only \
  --build-arg NEXT_PUBLIC_TURNSTILE_SITE_KEY=<approved-public-site-key-or-empty> \
  --tag <global-registry>/<repository>:<full-commit-sha> .
```

大陆构建把区域改成 `cn`，使用大陆区构建机和大陆区镜像仓库。推送后必须从仓库解析 `sha256:` digest；部署、计划和回滚只使用 `<registry>/<repository>@sha256:<digest>`，不得使用 `latest`、分支名或其他可变标签。

`IT_TOOLS_CSP_MODE` 是构建期参数：保持 `report-only`，先在 staging 观察 Turnstile、反馈、Worker、PWA 和代表工具页的违规；确认没有意外外部来源并完成切流前检查后，才用 `enforce` 重新构建同一候选。大陆构建不得引入境外 Turnstile 来源。`IT_TOOLS_CLIENT_IP_HEADER` 和 `IT_TOOLS_CLIENT_IP_HOPS` 必须匹配本区边缘代理实际覆盖的单个请求头；`IT_TOOLS_INTERNAL_ALLOWED_CIDRS` 可选配置为内部探针来源。迁移执行与回滚演练见[数据库迁移台账](../docs/database-migrations.md)；两区 CSP、代理、internal ACL 和回滚证据用 `pnpm security:prepare-drill` 与 `pnpm security:verify-drill` 校验，字段和失败关闭规则见[Staging 安全演练证据](../docs/staging-security-evidence.md)。

## 供应链证据（SBOM/扫描/签名）

PR 的 `Regional container` 任务只为构建产物生成 SPDX SBOM 和 Trivy JSON，并上传 `regional-supply-chain-<region>-<sha>` artifact。这些结果标记为构建证据，不推送镜像、不签名，也不能作为 registry digest 或发布证据。

真实推送、签名和不可变 digest 证据使用 `Regional supply chain` 工作流，只能在有 registry 权限的区域构建环境执行：

- 触发方式为 `workflow_dispatch`，必须输入完整 40 位 revision；job 会再次校验 checkout 后的 `HEAD`。
- `global` 使用 `self-hosted, linux, global` runner 和 `regional-global` environment；`cn` 使用 `self-hosted, linux, cn` runner 和 `regional-cn` environment。两区不能共用 registry、runner 或签名密钥。
- 每个 environment 需要 `REGISTRY`、`REGISTRY_USERNAME`、`REGISTRY_PASSWORD` secrets 和 `IMAGE_REPOSITORY` variable。`cn` 还必须提供区域本地 Trivy 数据库镜像 `TRIVY_DB_REPOSITORY`，以及 `COSIGN_PRIVATE_KEY`、`COSIGN_PASSWORD`、`COSIGN_PUBLIC_KEY`；`global` 使用 GitHub OIDC keyless，不配置 cn 的签名密钥。
- `global` 可选设置 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`；`cn` 始终传空。`IT_TOOLS_CSP_MODE` 默认 `report-only`，切流前发布构建可显式覆盖。
- 工作流先推送一个提交标签，再从 registry 解析 `sha256:` digest；后续签名、SBOM、扫描和证据都绑定该 digest。Trivy 对 `CRITICAL`/`HIGH` 失败关闭。
- 两区 artifact 下载到本地后运行：

  ```bash
  pnpm supply-chain:verify -- \
    --global-evidence .next/supply-chain/global.json \
    --cn-evidence .next/supply-chain/cn.json
  ```

  报告写入 `.next/release/supply-chain-gate-report.json`，要求同一完整 revision、两区不同 registry、不可变 digest、SBOM 哈希、扫描零阻断项、keyless/key 签名已验证；结论最多为 `eligible-for-registry-manual-approval`，仍需两区人工批准后才可进入晋级计划。

当前仓库只完成工作流和本地证据校验骨架；真实 registry、runner、签名密钥和两区 artifact 尚未执行，不能据此宣布镜像已发布。

## 生成晋级计划

正常升级必须同时提供每一区域当前稳定镜像作为回滚目标。首次部署没有旧镜像时，改用对应 `--global-first-deploy` 或 `--cn-first-deploy`；这只是显式记录没有自动回滚目标，仍需人工区域批准。

```sh
pnpm deployment:plan -- \
  --revision <full-commit-sha> \
  --global-origin https://<global-domain> \
  --global-image <global-registry>/<repository>@sha256:<candidate-digest> \
  --global-previous-image <global-registry>/<repository>@sha256:<stable-digest> \
  --cn-origin https://<cn-domain> \
  --cn-image <cn-registry>/<repository>@sha256:<candidate-digest> \
  --cn-previous-image <cn-registry>/<repository>@sha256:<stable-digest>
```

计划要求域名和镜像仓库跨区不同、镜像按 digest 固定、提交为 40 位完整 SHA，并明确写入 `crossRegionFallback: false` 和 `crossRegionDataSync: false`。

## 绑定晋级证据

候选在两区零流量入口启动后，分别以计划中的真实 HTTPS origin、同一部署计划和本区 readiness 密钥运行 `pnpm deployment:smoke`。HTTPS staging smoke 必须提供 `REGIONAL_SMOKE_PLAN`，报告会记录公开 origin 和 `evidenceMode: "staging"`，但不会记录 Bearer 密钥；localhost/CI 报告标记为 `ci-local`，只能作为构建证据，不能进入真实晋级证据。

```sh
REGIONAL_SMOKE_BASE_URL=https://<global-domain> \
REGIONAL_SMOKE_REGION=global \
REGIONAL_SMOKE_REVISION=<full-commit-sha> \
REGIONAL_SMOKE_READINESS_SECRET=<global-readiness-secret> \
REGIONAL_SMOKE_FORBIDDEN_ORIGIN=https://<cn-domain> \
REGIONAL_SMOKE_PLAN=.next/deployment/regional-deployment-plan.json \
REGIONAL_SMOKE_OUTPUT=.next/deployment/global-smoke.json \
pnpm deployment:smoke
```

大陆区使用本区域名、密钥、对侧禁用域名和独立输出重复执行。两份报告完成后，将它们与不可变部署计划绑定：

```sh
pnpm deployment:verify-promotion -- \
  --plan .next/deployment/regional-deployment-plan.json \
  --global-smoke .next/deployment/global-smoke.json \
  --cn-smoke .next/deployment/cn-smoke.json
```

校验器重新规范化整个计划，并要求两份报告为 `staging`、区域、完整 SHA、真实 origin、13 条路径、服务关闭态和禁止跨区结果完全匹配；输出只会给出 `eligible-for-regional-manual-approval`，仍需两区分别人工批准、网络观测和回滚演练，不能解释为 Go 或已上线。

## 上线与探针

每个区域独立执行以下顺序，不能用另一区域成功代替：

1. 以零流量或单独预览入口启动候选 digest，并从本区密钥管理器注入运行变量。
2. `GET /api/health` 必须返回 200、正确区域和计划中的完整 revision；该公开响应不返回 origin、密钥或供应商状态。
3. 使用本区独立 Bearer 密钥调用 `GET /api/internal/deployment-readiness`，必须为 200 且没有 `error` 能力。大陆纯本地首发应全部为 `disabled`。
4. 在本区执行首页、代表工具、PWA 安装/断网和静态资源 smoke test，确认没有请求另一地区域名。
5. 仅在本区人工批准后逐步切流并观察错误率、启动、健康和 CDN 命中；两区分别记录 Go/No-Go。

`/api/health` 是容器存活和制品身份探针；受保护的 deployment readiness 才检查配置与迁移。两者都通过仍不能替代供应商、备份恢复、隐私、无障碍或用户试用门槛。

## 回滚

出现健康失败、区域预检失败或本区 smoke test 失败时，停止晋级并把该区域流量切回计划中的 `previousImage` digest。只回滚受影响区域，不修改另一地区域，不把请求临时转发到另一地区域。回滚后重新验证健康、区域预检和代表流程，并保留失败候选 digest 供脱敏调查；若是首次部署且没有旧 digest，则关闭入口而不是跨区回退。迁移回滚与安全演练记录按[Staging 安全演练证据](../docs/staging-security-evidence.md)绑定同一完整 SHA，并分别覆盖 `global` 与 `cn`。
