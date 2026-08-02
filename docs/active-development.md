# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                 |
| -------- | -------------------------------------- |
| 状态     | 双区域 OCI 部署制品契约已完成          |
| 当前模块 | 发布候选与双区域部署                   |
| 当前任务 | 运行制品、晋级、探针与回滚治理         |
| PWA 累计 | 49 条、11,712,060 字节；全部 target 档 |
| 基线提交 | `6bec929`（本任务启动基线）            |
| 开始日期 | 2026-08-03                             |

## 本次完成

- Node 24 多阶段 Dockerfile 生成 standalone、非 root、带 region/revision label 和健康检查的 OCI 制品。
- 容器入口在启动前验证区域、HTTPS origin、完整 revision、开关、认证/账本归属及大陆供应商禁入。
- `/api/health` 只返回区域和 revision；配置/迁移继续由独立 Bearer readiness 检查。
- 双区域计划锁定同一 SHA、独立域名/registry、不可变候选/回滚 digest、首次部署和禁止跨区回退/同步。
- CI 新增 global/cn 双镜像构建、label 和真实健康响应矩阵；部署报告并入候选报告。
- 383 文件 2,920 项、lint、格式、部署检查、计划 CLI、276 页生产构建和 standalone 实际启动通过。
- 大陆注入 Resend 时在启动前仅返回 `CN_PROVIDER_CONFIGURED`；PWA 49 条、11,712,060 字节保持 target。
- 未跟踪的 `ravel-api-example.txt` 未读取、未修改、未暂存、未提交。

## 风险与锁定边界

- 本机 Docker daemon 未启动，镜像层构建未在本地执行；standalone 与入口已直接启动验证，PR 容器矩阵尚未远端运行。
- 大陆区仍只能发布纯本地工具；国内适配器未完成前反馈、账号、支付、Automation 与 Team 必须关闭。
- 未提供真实域名、区域 registry、平台账号或密钥，不能创建/推送镜像或调用真实区域探针。
- 还缺远端容器/CI、分支保护、真实两区推送和回滚、人工隐私/VoiceOver 及 5–8 名试用，销售继续关闭。

## 下一任务目标

在有权限的 staging 环境执行首次双区域制品演练：为同一候选 SHA 分别构建并推入国际/大陆本区 registry，生成显式 first-deploy 计划，注入各区独立 origin/readiness 密钥，验证 health、受保护 readiness、PWA/代表工具 smoke 和关闭入口回滚；不启用销售或任何大陆服务端能力。
