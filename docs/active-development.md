# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                      |
| -------- | ----------------------------------------------------------- |
| 状态     | 剩余 P2 产品价值评估与 PR 流程固化完成；无进行中任务        |
| 当前模块 | 仓库治理（非工具模块）                                      |
| 当前任务 | 无；本轮工作分支 `docs/p2-backlog-evaluation` 经 PR 提交    |
| PWA 累计 | 59 条、11,656,439 字节；entries/bytes 均 target             |
| 基线提交 | 工程基线 `074bb6d`；评估基线 `main` `53839ac`（2026-12-16） |

## 本次完成

- P2 评估：按[路线图决策框架](roadmap-decision-framework.md)的五维权重逐项复核并评分 11 项剩余 P2，排序、依据与准入建议见[剩余 P2 清单产品价值评估](p2-backlog-evaluation.md)。最高可行动候选为 CSV/TSV 公式负数；E2EE 同步快照分数最高但需先锁定产品与 schema 契约。本轮未修复任何 P2，所有候选项产品状态保持“未验证”。
- PR 流程：`AGENTS.md` 固化不得直接修改或绕过 `main`、从 `main` 创建短期分支、通过 PR 必需检查并经仓库所有者确认合并、合并后删除短期分支；三个项目技能同步引用。`main` 仍是唯一长期分支。
- 分支保护：`main` 现有保护经 GitHub API 复核为严格三项必需检查且禁止强推/删除；将 PR-only（0 必需审批）、管理员生效和禁止绕过的配置更新被当前执行权限拦截，**尚未生效**，待用户授权后由管理员配置并复核。
- 发布文档：`docs/release-readiness-checklist.md` 与 `docs/external-release-evidence.md` 已同步 API 实况，并注明 `release:verify-external` 当前只校验三项必需检查，PR-only 与管理员生效仍由管理员人工确认。

## 涉及工作树

- 本轮改动：新增 `docs/p2-backlog-evaluation.md`，更新 `docs/roadmap-decision-framework.md`、`AGENTS.md`、`.opencode/skills/` 三个技能、两份发布文档及交接、进度、历史文档。
- 仅文档与治理变更；未改业务代码、测试、注册表、PWA 缓存、隐私边界或服务端默认值。

## 验证

- 本地：`pnpm lint`、`pnpm format:check`、`pnpm docs:check`、`pnpm verify:quick` 通过（unit 255 文件 / 2,519 项、component 162 文件 / 729 项）；11 项加权分逐项复算一致。
- 远端：`main` 在合并前保持 `53839ac`，未直接推送；改动通过短期分支 PR 提交，必需检查结果以 PR 为准。
- 未运行生产构建、完整 PWA 或跨浏览器套件：本轮为文档与治理变更。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- `main` 的 PR-only 保护与管理员生效尚未在 GitHub 生效；当前执行权限无法更新该设置，仓库规则要求经 PR 交付。
- P2 边界项已完成价值评估但均未修复：E2EE 同步快照、TOML 日期、Compose 插值卷和 OTP 冒号需先决策；其余按评估后续安排。所有产品状态保持“未验证”。
- 跨标签页删除草稿仍可能被另一标签页自动保存重建；文件检查器按设计只读 Gzip 头尾，不解压内容；多成员 Gzip 的 listing 仍只显示最后一个 member 的 ISIZE。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。

## 下一任务目标

- 从 `main` 创建新的短期分支，优先实现 CSV/TSV 负数值导出修复及单元、组件和定向浏览器验证，通过 PR 合入；PR-only 分支保护配置需先获得用户授权。发布证据仍等待外部条件。
