# 当前开发交接

> 本页是未提交工作树的短期连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short` 和 `git diff --stat`；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目       | 当前值                                |
| ---------- | ------------------------------------- |
| 状态       | 已交接                                |
| 当前目标   | 新增 AES-GCM 本地加解密工具           |
| 当前检查点 | UI 与平台集成（已完成，待验收与关闭） |
| 工作树基准 | `f10802d`；其上为本检查点未提交变更   |
| 开始日期   | 2026-07-22（Asia/Shanghai）           |

## 成功标准

- 双语工作台覆盖密钥生成、文本/文件加解密、AAD、自动/手动 IV、原始字段和 JSON 包。
- 30 秒 Worker 执行器支持取消、进度、输入 transferable 和错误收敛。
- 工具以 `secret`、无历史策略接入注册表、路由、搜索、Metadata 和文本工作区。

## 范围与决定

- 生成密钥自动以 Base64URL 装入当前会话并默认隐藏，可切换编码或 `oct` JWK。
- 预设只保存安全设置；密钥、AAD、原始字段、文件和结果不持久化。
- 工作区只接收明文或 JSON 包，只输出 JSON 包或认证成功的 UTF-8 明文。
- 本检查点不修改 E2E/PWA 基准、长期进度或历史，不创建提交。

## 已完成

- 新增复用 Hash/Crypto Worker 的 30 秒 AES-GCM 执行器及 transferable 文件输入。
- 新增双语工作台、会话内密钥生成、遮蔽/复制/下载、文本和文件加解密。
- 支持 AAD、手动 IV 警告、原始字段、严格 JSON 包导入、脱敏报告和二进制下载。
- 注册 `aes-gcm` 双语路由、唯一 `lock-keyhole` 图标、相关工具和动态工作区端口。
- 组件证据覆盖隐私预设、工作区隔离、文件边界、JSON 导入、认证/UTF-8 错误和取消。

## 未提交工作树

- AES-GCM 工作台、执行器与测试：`src/features/tools/aes-gcm/`。
- 注册表、renderer、图标与公共图标类型：`src/lib/tools/`、`src/features/tools/tool-renderer.tsx`、`src/components/layout/tool-icon.tsx`。
- 交接：本页。

## 验证

- AES-GCM 执行器/工作台组件：2 个文件、11 项通过。
- AES-GCM 核心与注册表定向单测：2 个文件、36 项通过。
- `pnpm lint`、`pnpm format:check`、`git diff --check`：通过。
- `pnpm build`：通过；95 个静态页面，Serwist 构建输出 118 个预缓存条目。

## 剩余工作与风险

- 尚未运行真实 Chromium 加密→解密、复制/下载、双语和无网络请求工作流。
- 118 条只是构建观测；生产态 PWA 体积、离线打开与预算仍需独立实测。
- 工具未完成验收，因此 `development-progress.md` 与历史归档尚未更新。
- 自签名证书序列号既有随机失败仍是独立缺陷，不在本工作树范围。

## 下一任务目标

完成 AES-GCM 验收与关闭：新增定向 Chromium 工作流和 PWA 工具清单，实测生产态 118 条/14 MiB 预算及离线可用性，通过后更新开发进度与历史归档并收敛本页。
