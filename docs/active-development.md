# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                 |
| -------- | ------------------------------------------------------ |
| 状态     | 接管基线梳理、分支清理与 CI 基线准备完成；无进行中任务 |
| 当前模块 | 仓库治理（非工具模块）                                 |
| 当前任务 | 无                                                     |
| PWA 累计 | 52 条、11,798,539 字节；entries/bytes 均 target        |
| 基线提交 | `f434ff1`；开始日期 2026-12-15                         |

## 本次完成

- 基线对齐：确认 `f434ff1` 已包含 UI 框架与公共模块修复批次；重新生成当前 PWA 报告，消除旧报告绑定 `c649a26` 的偏差；更新过期的交接、进度与历史文档。
- 分支策略：本地与远端仅保留 `main`，删除 `codex/dev` 与已合并的 `opencode/deepseek-4.1-flash`；工作流触发、发布证据契约、测试与生效文档移除 `codex/dev` 硬编码。
- CI 与分支保护：仓库改为 public 后启用 GitHub Actions；`main` 已配置必需检查 `CI / quality`、`Regional container / image (global)`、`Regional container / image (cn)`，并禁止强推和删除。
- 基线 dispatch：CI run `49573569512` 在 coverage 阶段失败，原因是两个组件测试依赖运行环境时区；已在本地改为与时区无关，`TZ=UTC pnpm test:coverage` 416 文件 / 3,242 项通过。Regional container run `49573581448` 因 `trivy-action@0.28.0` 标签不存在失败，已修正为 `v0.28.0` 并通过部署契约检查。两处修复尚待提交/推送后重跑远端验证。
- 凭据边界：`.gitignore` 忽略 `.claude/settings.local*.json`；已确认 `.claude` 从未进入 Git 历史，未提交任何本地 Token 文件。
- 发布文档：`AGENTS.md`、`docs/external-release-evidence.md`、`docs/release-readiness-checklist.md` 同步 main-only 规则与当前分支保护状态。

## 涉及工作树

- 无进行中改动；本轮治理作为单一收口提交落在基线 `f434ff1` 之后。

## 验证

- `pnpm verify:delivery`：通过（lint、format、unit 254/2,513、component 162/729、docs:check、deployment contract、migration ledger、276 页生产构建）；PWA 报告 52 条、11,798,539 字节，target。
- `TZ=UTC pnpm test:coverage`：通过，416 文件 / 3,242 项，覆盖率 statements 80.56%、branches 76.34%、functions 81.48%、lines 83.34%。
- `pnpm deployment:check`、`pnpm migrations:check`、`pnpm registry:check` 通过。
- 远端：GitHub Actions 已启用；`main` 分支保护经 API 复核包含三项必需检查且禁止强推/删除；远端分支仅 `main`。
- 远端基线 run 真实结果：修复后的 CI 与 Regional container 尚未重跑，不记为远端通过；full-browser 连续三次成功证据未采集。

## 风险与锁定边界

- 推送本轮提交后需重新 dispatch `CI` 与 `Regional container`，确认两项基线真实通过；随后再评估 full-browser 连续证据。
- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- P2 低风险边界项仍待按需评估：OTP 冒号、Base64 填充位、Cron 参考时刻宽松解析、TOML 日期、CSV 公式负数、ZIP EOCD、Protobuf 空消息、Compose 插值卷、Punycode 孤立代理、PAX size、E2EE 同步快照等。
- 跨标签页删除草稿仍可能被另一标签页自动保存重建；文件检查器按设计只读 Gzip 头尾，不解压内容；多成员 Gzip 的 listing 仍只显示最后一个 member 的 ISIZE。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。
- 未改变工具注册、PWA 预缓存集合、隐私边界或服务端默认值。

## 下一任务目标

- 推送收口提交并重跑 CI 与 Regional container 基线；随后按产品价值评估剩余 P2 清单或启动下一工具模块。
