# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                            |
| -------- | ------------------------------------------------- |
| 状态     | Stripe 账单与权益 V1 已完成；下一任务为同步服务端 |
| 当前模块 | Pro 账号、权益与端到端加密同步                    |
| 当前任务 | Stripe Hosted Billing 与 PostgreSQL 权益投影      |
| PWA 累计 | 46 条、11,373,827 字节；全部 target 档            |
| 基线提交 | `e733b78`（任务启动基线；本页随当前提交归档）     |
| 开始日期 | 2026-08-02                                        |

## 本次完成

- 锁定 `stripe@22.3.2` 及 SDK 携带的 `2026-06-24.dahlia` API；新增完整环境校验，国际区才可启用 Stripe，销售开关默认关闭。
- 新增月/年 Hosted Checkout 与 Customer Portal：客户端只提交枚举周期，服务端选择并验证 USD 5/月或 USD 48/年固定 Price；操作 UUID 作为幂等键，外部请求 10 秒超时。
- 首次符合条件账号可获得 14 天无卡试用；资格、占用和已使用状态在 PostgreSQL 原子保存，页面刷新或并发请求不会静默变成直接付费。
- 写请求限制同源、2 KiB 精确 JSON、账号会话和每账号限流；返回 URL 在服务端与客户端双重限制为 Stripe Hosted 域名。
- Webhook 限制 256 KiB 原始正文，先验签再原子认领 Event ID；重复和并发处理安全，失败返回非 2xx，完成记录按 90 天窗口清理。
- 所有订阅事件重新读取当前 Subscription 以抵抗乱序；未知价格失败关闭，投影状态派生 15 分钟权益、7 天欠费只读和 30 天取消出口窗口。
- 新增账单迁移、双语账号账单状态/价格/隐私文案；客户端不接收 Customer、Subscription、Event、Price ID、邮箱、Token、IP 或原始 User-Agent。
- 账单/权益 Unit 10 文件 28 项、账号组件 5 项、Chromium/Pixel 7/axe 8 项、定向 lint、格式和生产构建通过；274 页，PWA 46 条、11,373,827 字节 target。
- `ravel-api-example.txt` 未读取、未修改、未暂存。

## 风险与锁定边界

- 当前只有可部署实现；没有创建或连接 Supabase、Resend、GitHub、Stripe sandbox、Price、Portal 配置或 Webhook 端点，迁移未应用到真实数据库。
- `IT_TOOLS_PRO_SALES_ENABLED` 与 `IT_TOOLS_WORKFLOW_SYNC_ENABLED` 必须同时为 `true` 才能结账；当前两者都必须保持 `false`，直到 E2EE 同步、Stripe sandbox 与生产门槛完成。
- 当前无同步 API 或云端密文；本地工作流继续无需账号或付费，登录和账单不会上传工具内容或工作流明文。
- Stripe 运行时只允许国际区；中国大陆区需独立主体、许可、国内支付供应商、数据库和数据说明。
- Passkey、账号删除/恢复重放、真实退款流程和 Team 继续后置；Stripe 法定账务记录不能承诺随应用账号同步删除。

## 下一任务目标

纵向实现 E2EE 工作流同步服务端存储与条件 API：新增密文/墓碑迁移、GET 列表与游标、`If-None-Match: *` 创建、强 ETag/`If-Match` 更新、DELETE 写 30 天墓碑、50 条/2 MiB/24 KiB/120 写每小时额度、同源 CSRF 与短期权益检查；只接受既有严格 wire contract，不记录或解析明文/密文正文，使用内存/数据库适配器模拟并发冲突，不在同一任务接入真实云项目或开启销售。
