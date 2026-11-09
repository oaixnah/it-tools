# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                               |
| -------- | -------------------------------------------------------------------- |
| 状态     | 维护优化 P0-0/P0-1/P0-2/P0-4/P1-1/P1-2a/P1-2b/P1-2c/P1-3/P1-4 已完成 |
| 当前模块 | 开发与维护模式优化                                                   |
| 当前任务 | P2-4 安全收口（下一项）；P0-3 仍阻塞                                 |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target                      |
| 基线提交 | `7ae7b5d`（P1-4 任务起点）；代码基线 `7ff064c`                       |
| 开始日期 | 2026-11-09                                                           |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- 新增 `docs/release-index.md`：发布、部署和外部证据的唯一入口，按所有者链接候选清单、外部证据、试用协议、区域晋级、HMAC 轮换和 PWA 离线架构。
- 新增 `docs/adr/`：Pro 价值/供应商和区域部署/HMAC 轮换四个决策迁移为 dated ADR，增加状态、日期、实施状态、关联和后果；运营契约仍由原文档维护。
- 保守去重 Pro 文档：额度以 ADR-0001 为准，供应商/会话/价格以 ADR-0002 为准，区域模型以 ADR-0003 为准；未删除独有事实，未改变任何决策或实现边界。
- `scripts/check-doc-metrics.mjs` 并入本地链接和锚点校验；`pnpm docs:check` 现在同时拒绝缺失文件、错误锚点、越界链接和行数/指标漂移。
- 更新 README、开发进度、产品蓝图、发布清单、外部证据、试用协议、PWA 文档、release/maintenance 技能和优化计划引用。
- `pnpm docs:check`、`pnpm format:check`、`pnpm verify:quick` 通过；未执行构建和浏览器测试（仅文档与文档校验脚本变更）。

## 涉及工作树

- `docs/release-index.md`、`docs/adr/`、`README.md`、`scripts/check-doc-metrics.mjs`、`.opencode/skills/`、README 所链文档、优化计划/active/progress/history。

## 风险与锁定边界

- P0-3 需要 GitHub 权限和一次 PR 运行；当前环境无 GitHub CLI/凭据，CI workflow 未改。
- 未改工具业务逻辑、文案、隐私边界、资源上限、注册表、离线工具集合、发布脚本行为或任何服务端开关。
- ADR 迁移只移动文档并补充元数据；Pro/区域数值和流程保留在唯一所有者，未删除独有事实。
- 真实 staging、远端 CI/分支保护、区域 digest/探针、人工隐私/VoiceOver 与 5–8 名试用仍未执行。
- 本地通过不代表供应商连接、合规批准、公开发布或产品价值已验证。

## 下一任务目标

推进 P2-4 安全收口：先审计 CSP/Permissions-Policy、反馈代理 IP、internal ACL/限流和迁移台账，拆分可本地验证的小步并补测试；CSP 与代理改造仍需 staging 验证。P0-3、P2-1、P2-2、P2-3 继续等待 GitHub/registry/staging 权限。
