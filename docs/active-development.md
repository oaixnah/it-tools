# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                           |
| -------- | ------------------------------------------------ |
| 状态     | JSON Automation API V1 已完成；等待区域生产接入  |
| 当前模块 | Pro 同步与受控自动化基础                         |
| 当前任务 | 区域 HMAC API Key、JSON 执行、事务配额与账户体验 |
| PWA 累计 | 47 条、11,461,535 字节；全部 target 档           |
| 基线提交 | `2c9efa5`（任务启动基线；本页随当前提交归档）    |
| 开始日期 | 2026-08-02                                       |

## 本次完成

- 权益快照升级到 V3：Pro/Team 有效或试用状态获得 `automation-api` 写权限；Pro 为 60 次/Key/小时，Team 600 次，账号总量均为两倍；欠费和取消无调用权限。
- 新增迁移 006：区域 API Key 只保存 HMAC、安全前缀和生命周期；幂等记录只保存请求指纹，用量只保存账号/Key/时间戳，所有行随账号删除级联清除。
- Key 由浏览器生成并只在当前页面内存显示一次，最多 10 个、90 天到期；创建和撤销要求最近十分钟验证，不写入 Web Storage、IndexedDB、历史或同步。
- `POST /api/v1/tools/json-formatter` 支持 format/minify/validate/sort/repair，输入 64 KiB、输出 256 KiB；JSON 明文只进入新加坡区域服务器内存，不写数据库、日志、历史或同步。
- PostgreSQL 以账号事务锁串行预留 Key/账号滚动小时配额；相同请求幂等重放不重复计费，429 返回有界 `Retry-After`，错误不回显输入。
- Automation API 当前仅允许 global + 完整 Stripe 账单平面显式开启；中国大陆区等待独立国内支付权益、数据库、域名和密钥，不能复用国际区。
- 账户页、双语离线帮助、环境变量、公开 API 契约、供应商/Pro/蓝图/进度文档已同步；本地 JSON Formatter 继续完整免费。
- Unit 11 文件 47 项、组件 3 文件 15 项、Chromium/Pixel 7 12 项、axe、缓存、离线帮助、lint、格式和生产构建通过；274 页，PWA 47 条、11,461,535 字节 target。
- 未跟踪的 `ravel-api-example.txt` 未读取、未修改、未暂存、未提交。

## 风险与锁定边界

- 真实 Better Auth/PostgreSQL/Stripe 未连接；销售、同步、生命周期和 Automation API 开关必须保持 `false`，不能宣称已公开支持。
- Automation JSON 是区域服务器明文，不受 E2EE 同步保护；生产启用前必须验证代理、CDN、APM、错误上报与日志均不记录请求体、响应体或 Authorization。
- HMAC 密钥轮换尚无双密钥窗口；启用前需实现轮换/强制重发方案、到期通知，并在真实 PostgreSQL 做跨 Key 并发限流与幂等压力测试。
- 中国大陆区仍需主体、备案/许可及国内邮件、验证、支付、反馈、数据库、备份和日志供应商；不得复用国际区账号、Key/HMAC、用量、请求、备份或日志。
- 定时任务、Webhook、任意工具云端执行、运行日志、IP 白名单、Team 协作与 Passkey 继续后置。

## 下一任务目标

取得部署授权与区域凭据后，先在国际区 sandbox 完成迁移 001–006、Stripe 权益、真实 PostgreSQL 并发压力、代理/APM 零正文审计、HMAC 轮换和账号删除/备份恢复验证；证据通过后才可逐项开启服务端能力。中国大陆区需另行锁定国内支付与完全隔离数据面，不得复制国际区密钥或用户数据。
