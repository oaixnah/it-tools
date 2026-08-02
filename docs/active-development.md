# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                 |
| -------- | -------------------------------------- |
| 状态     | 双区域用户表面与离线 smoke 已完成      |
| 当前模块 | 发布候选与双区域部署                   |
| 当前任务 | 区域镜像用户表面与 PWA 验收            |
| PWA 累计 | 49 条、11,712,172 字节；全部 target 档 |
| 基线提交 | `a43826a`（本任务启动基线）            |
| 开始日期 | 2026-08-03                             |

## 本次完成

- global/cn PR 镜像分别注入独立 origin/readiness，并运行同一脱敏区域 smoke。
- GET/HEAD health 校验本区与完整 revision；readiness 未授权为 401，授权后八项服务能力全 disabled。
- 中英文首页、帮助、Pro、离线目录、Manifest 和 Service Worker 共 13 条路径不得含对侧 origin。
- global 只显示尚未销售的方案预览，cn 只显示大陆 Pro 暂不可用；两者均无开始试用动作。
- 两次独立 production build 与真实 standalone smoke 通过；384 文件 2,926 项、lint、格式和部署报告通过。
- PWA 保持 49 条、11,712,172 字节 target。
- 未跟踪的 `ravel-api-example.txt` 未读取、未修改、未暂存、未提交。

## 风险与锁定边界

- 本机 Docker daemon 未启动，远端 PR 容器矩阵尚未运行；两个区域 standalone 构建均已真实 smoke。
- 大陆区仍只能发布纯本地工具；国内适配器未完成前反馈、账号、支付、Automation 与 Team 必须关闭。
- 未提供真实域名、区域 registry、平台账号或密钥，不能创建/推送镜像或调用真实区域探针。
- 还缺远端容器/CI、分支保护、真实两区推送和回滚、人工隐私/VoiceOver 及 5–8 名试用，销售继续关闭。

## 下一任务目标

在有权限的 staging 环境执行首次双区域制品演练：为同一候选 SHA 分别构建并推入国际/大陆本区 registry，生成显式 first-deploy 计划，以真实 origin/readiness 密钥重跑区域 smoke，并用入口/CDN 网络证据确认无跨区依赖后演练关闭入口回滚；不启用销售或任何大陆服务端能力。
