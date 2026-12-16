# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                |
| -------- | --------------------------------------------------------------------- |
| 状态     | 剩余 P2 产品价值评估、PR 流程固化与 `main` 分支保护完成；无进行中任务 |
| 当前模块 | 仓库治理（非工具模块）                                                |
| 当前任务 | 无；`main` 已启用 PR-only 保护，发布证据检查名与保护记录已同步        |
| PWA 累计 | 59 条、11,656,439 字节；entries/bytes 均 target                       |
| 基线提交 | 工程基线 `074bb6d`；评估合并 `main` `658f420`（2026-12-16）           |

## 本次完成

- P2 评估：按[路线图决策框架](roadmap-decision-framework.md)的五维权重逐项复核并评分 11 项剩余 P2，排序、依据与准入建议见[剩余 P2 清单产品价值评估](p2-backlog-evaluation.md)。最高可行动候选为 CSV/TSV 公式负数；E2EE 同步快照分数最高但需先锁定产品与 schema 契约。本轮未修复任何 P2，所有候选项产品状态保持“未验证”。
- PR 流程：`AGENTS.md` 固化不得直接修改或绕过 `main`、从 `main` 创建短期分支、通过 PR 必需检查并经仓库所有者确认合并、合并后删除短期分支；三个项目技能同步引用。`main` 仍是唯一长期分支。
- 分支保护：用户确认后，通过 GitHub API 在 `main` 启用严格必需检查（`quality`、`image (global)`、`image (cn)`）、PR-only（0 必需审批、`dismiss_stale_reviews=true`）、`enforce_admins=true` 和禁止强推/删除。旧保护检查名带 workflow 前缀导致 PR #4 被判缺失必需检查；校正为实际 check-run 名后 PR #4 以 squash 合并为 `658f420`，短期分支 `docs/p2-backlog-evaluation` 已删除。
- 发布与证据契约：`src/lib/deployment/github-evidence.mjs`、`external-release-evidence.mjs`、对应测试与两份发布文档的必需检查名已统一为实际 check-run 名。
- 发布文档：`docs/release-readiness-checklist.md` 与 `docs/external-release-evidence.md` 同步保护配置与检查名；`release:verify-external` 仍只校验三项必需检查，其余保护范围由管理员人工确认。

## 涉及工作树

- 本轮改动：发布证据脚本及测试、两份发布文档、交接、进度与历史文档。
- 仅治理与发布证据契约修正；未改工具行为、注册表、PWA 缓存、隐私边界或服务端默认值。

## 验证

- 本地：`pnpm lint`、`pnpm format:check`、`pnpm docs:check`、`pnpm verify:quick` 通过（unit 255 文件 / 2,519 项、component 162 文件 / 729 项）；11 项加权分逐项复算一致。
- 远端：PR #4 的 `quality`、`image (global)`、`image (cn)` 三项必需检查全部成功；`main` 保护设置经 GitHub API 复核，合并后 `main` 为 `658f420`。
- 未运行生产构建、完整 PWA 或跨浏览器套件：本轮为文档、治理与发布证据契约修正。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- `release:verify-external` 只核对 GitHub API 可见的三项必需检查；PR-only、管理员生效和绕过规则仍需发布负责人人工确认。
- P2 边界项已完成价值评估但均未修复：E2EE 同步快照、TOML 日期、Compose 插值卷和 OTP 冒号需先决策；其余按评估后续安排。所有产品状态保持“未验证”。
- 跨标签页删除草稿仍可能被另一标签页自动保存重建；文件检查器按设计只读 Gzip 头尾，不解压内容；多成员 Gzip 的 listing 仍只显示最后一个 member 的 ISIZE。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 从 `main` 创建新的短期分支，优先实现 CSV/TSV 负数值导出修复及单元、组件和定向浏览器验证，通过 PR 合入；发布证据仍等待外部条件。
