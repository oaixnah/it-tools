# Staging 安全演练证据

本页是 staging CSP 观察、受控代理 IP、internal ACL/限流和数据库迁移回滚证据的唯一所有者。证据命令只判断演练记录是否完整、同一 SHA、两区独立且与当前迁移台账一致；通过后结论最多为 `eligible-for-staging-security-manual-approval`，不切换 CSP enforce、不授权部署、不替代[发布候选就绪清单](release-readiness-checklist.md)的最终 Go/No-Go。

## 命令

在候选提交上完成构建、部署预检和迁移检查后运行：

```bash
pnpm migrations:check
pnpm security:prepare-drill
```

模板写入 `.next/release/staging-security-drill-template.json`，默认不覆盖已有文件。把模板复制到受控位置填写真实 staging 证据，然后用同一提交运行：

```bash
pnpm security:verify-drill -- --evidence <staging-security-evidence.json>
```

报告写入 `.next/release/staging-security-gate-report.json`；已有报告时使用新的 `--output`。两个命令都要求工作树没有已跟踪改动，并绑定当前 `HEAD` 的完整 40 位 SHA。

## 两区规则

`global` 与 `cn` 必须各自提供完整证据，不能用一区成功替代另一区：

| 项目                      | `global`                                       | `cn`                                |
| ------------------------- | ---------------------------------------------- | ----------------------------------- |
| CSP 页面覆盖              | `home`、Turnstile、反馈、Worker、PWA、代表工具 | `home`、Worker、PWA、代表工具       |
| `turnstile`/`feedback`    | 必须为 `true`                                  | 必须为 `null`（当前不提供国际反馈） |
| `turnstileRemoteIpStable` | 必须为 `true`                                  | 必须为 `null`                       |
| 代理头与 internal ACL     | 按本区边缘代理和密钥配置                       | 按本区边缘代理和密钥配置            |
| 迁移回滚                  | 本区隔离库或快照恢复                           | 本区隔离库或快照恢复                |

证据不得声明跨区结果，`crossRegionFallback` 在报告中固定为 `false`。

## 证据字段

所有时间使用带时区的 ISO 8601，所有 `evidenceUrl` 必须是无用户名、密码、查询参数或 fragment 的 HTTPS 地址。证据不得包含 IP、Token、Bearer 密钥、备份凭据、HAR、原始日志、用户输入或未脱敏截图。

### CSP

- `status: "passed"`；`observedMode: "report-only"`。
- `observedFrom`/`observedTo` 为观察窗口，`reviewedAt` 不早于 `observedTo`。
- `pages` 按上表覆盖；`violationCount` 为观察期内记录的违规数。
- `unexpectedOrigins` 必须为空数组；存在意外外部来源时不得填写 `passed`。
- `enforceDecision: "approved"` 表示人工已审阅并同意后续切换 enforce。
- `reviewedBy` 使用 2–64 位匿名标识，不填姓名或邮箱。

### 代理与 internal

- `header` 只能是 `cf-connecting-ip`、`x-real-ip` 或 `x-forwarded-for`；非 XFF 头只能使用 1 个可信跳。
- `trustedHops` 为 1–8，必须与边缘代理实际覆盖一致。
- `spoofedLeftEntriesIgnored`、`rateLimitKeyStable`、`noConfigurationLeak` 必须为 `true`。
- `allowlistConfigured` 必须为 `true`；internal 状态固定为授权 200、缺 Token 401、allowlist 外 403、限流 429。
- `global` 还必须证明 Turnstile `remoteip` 使用同一解析地址；`cn` 不得声明该能力。

### 迁移回滚

- `targetVersion` 与 `targetChecksum` 必须等于当前 `migrations/*.sql` 的最新版本和 SHA-256；模板已预填，不应手工修改。
- `dryRunPendingVersions` 为本次 dry-run 看到的待应用版本，升序、唯一、不得高于目标版本；已是最新时可为空。
- 时间顺序为 `dryRunAt` ≤ `appliedAt` < `restoredAt`。
- `readinessAfterApply` 必须为 200；`restoredVersion` 必须等于目标版本；`ledgerMatchesAfterRestore` 必须为 `true`。
- `backupReference` 只填不透明快照或备份编号，不能包含空格、凭据或连接串。

## 失败关闭

以下任一情况都会拒绝生成报告：

- 证据不是当前完整 SHA、环境不是 `staging`、缺少任一区域、字段缺失或多余；
- 任一区块 `status` 不是 `passed`，CSP 不是 `report-only`、页面未覆盖、存在意外来源、enforce 未批准或复核早于观察结束；
- 代理头或跳数非法、左侧伪造项被信任、限流键不稳定、`global` 未验证 Turnstile `remoteip`、`cn` 错误声明 Turnstile；
- internal 未配置 allowlist、状态码不是 200/401/403/429 或响应泄露配置；
- 迁移版本或校验和与当前台账不一致、dry-run/apply/restore 时间顺序错误、待应用版本非法、readiness 不是 200、恢复版本不一致或恢复后台账不一致；
- URL 带凭据/查询参数/fragment、时间或复核人非法、工作树有已跟踪改动或证据不属于当前 `HEAD`。

## 证据边界

- `security:verify-drill` 只校验脱敏证据结构、同一 SHA、两区完整性和当前迁移台账，不访问 staging、代理、Turnstile、数据库或备份系统。
- 真实 CSP 观察、代理头覆盖、internal ACL/限流、数据库 apply 和快照恢复仍需要 staging、区域数据库和备份权限；没有真实证据时保持 No-Go。
- 本报告当前不并入 `release:verify-external` 的 JSON 门槛；发布负责人必须在最终人工 Go/No-Go 前单独核对。
- 通过本门禁只表示可以进入两区人工 staging 安全批准，不表示公开部署、切流或销售已获批准。

相关所有者：[发布与证据索引](release-index.md)、[发布候选就绪清单](release-readiness-checklist.md)、[数据库迁移台账](database-migrations.md)、[双区域 OCI 运行手册](../deploy/README.md)。
