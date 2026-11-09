# 发布与证据索引

本页是发布、部署和外部证据的唯一入口。具体规则只在所有者文档维护；本页只给出顺序和链接。自动化最多输出 `eligible-for-final-manual-go-no-go`，最终 Go/No-Go 由人工签署。

## 证据链

| 阶段         | 动作                                                                                              | 所有者                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1. 本地候选  | `pnpm deployment:check` → `pnpm migrations:check` → `pnpm build` → `pnpm release:report`          | [发布候选就绪清单](release-readiness-checklist.md)、`it-tools-release` 技能                      |
| 2. 外部证据  | `pnpm release:prepare-external` → `pnpm release:status-external` → `pnpm release:verify-external` | [外部发布证据包](external-release-evidence.md)                                                   |
| 3. 区域晋级  | `pnpm deployment:plan` → 两区 `pnpm deployment:smoke` → `pnpm deployment:verify-promotion`        | [ADR-0003](adr/2026-08-02-regional-deployment-readiness.md)、[OCI 运行手册](../deploy/README.md) |
| 3a. 供应链   | 两区 `Regional supply chain` → `pnpm supply-chain:verify`                                         | [OCI 运行手册](../deploy/README.md)                                                              |
| 3b. 安全演练 | `pnpm security:prepare-drill` → 填写证据 → `pnpm security:verify-drill`                           | [Staging 安全演练证据](staging-security-evidence.md)                                             |
| 4. 人工检查  | Chromium 键盘、Safari + VoiceOver、隐私与离线                                                     | [发布候选就绪清单](release-readiness-checklist.md)                                               |
| 5. 用户试用  | 5–8 名目标开发者、中英文覆盖、三项任务                                                            | [首轮用户试用协议](usability-trial-protocol.md)                                                  |
| 6. 最终判定  | 人工 Go/No-Go                                                                                     | [发布候选就绪清单](release-readiness-checklist.md)                                               |

## 文档所有者

| 主题                     | 唯一所有者                                                  | 说明                                 |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------ |
| 候选门槛与 Go/No-Go      | [发布候选就绪清单](release-readiness-checklist.md)          | 人工检查、问题分级和最终结论         |
| 外部证据 JSON 与失败关闭 | [外部发布证据包](external-release-evidence.md)              | 字段、URL 约束、验收规则             |
| 试用协议与记录模板       | [首轮用户试用协议](usability-trial-protocol.md)             | 任务、样本、匿名记录和汇总           |
| 双区域模型、预检与晋级   | [ADR-0003](adr/2026-08-02-regional-deployment-readiness.md) | 区域边界、readiness、OCI 和晋级      |
| 区域镜像供应链证据       | [OCI 运行手册](../deploy/README.md)                         | digest、SBOM、扫描、签名与人工批准   |
| Staging 安全演练证据     | [Staging 安全演练证据](staging-security-evidence.md)        | CSP、代理、internal ACL 与迁移回滚   |
| 区域 HMAC 轮换           | [ADR-0004](adr/2026-08-02-regional-hmac-rotation.md)        | 环境变量、轮换窗口、回滚             |
| 数据库迁移台账与回滚     | [数据库迁移台账](database-migrations.md)                    | 文件契约、apply/baseline、演练       |
| PWA 离线架构             | [PWA 离线工具壳架构](pwa-offline-architecture.md)           | 离线壳与缓存策略；数值以构建报告为准 |
| Pro/区域决策             | [架构决策记录](adr/README.md)                               | ADR-0001/0002/0003/0004              |

## 证据边界

- 本地通过、本地开发服务器 E2E、机器报告或自报 JSON 都不等于远端 CI、真实区域、人工检查或用户试用证据。
- PR 的 SBOM/漏洞扫描 artifact 只证明构建产物，不等于 registry digest、签名或已推送镜像证据。
- Staging 安全演练证据独立于外部证据 JSON；通过 `security:verify-drill` 只表示可进入两区人工 staging 安全批准。
- 失败关闭、候选门槛和数值来源分别由发布清单、外部证据包和构建报告维护；本页不重复规则。
