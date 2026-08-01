# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                    |
| -------- | ------------------------------------------------------------------------- |
| 状态     | Pro 供应商、商业状态及 provider-neutral 会话/权益契约已提交，等待产品确认 |
| 当前模块 | Pro 账号、权益与端到端加密同步                                            |
| 当前任务 | 等待确认供应商、区域、价格、试用和删除边界                                |
| PWA 累计 | 43 条、11,304,301 字节；全部 target 档                                    |
| 基线提交 | `640696c`（Pro 账号与账单契约）                                           |
| 开始日期 | 2026-08-02                                                                |

## 本次完成

- 官方比较 Better Auth、Supabase Auth、Clerk 与自管方案；Supabase Auth 标准 SSR 需浏览器读取刷新令牌，不符合既定 HttpOnly 会话边界。
- 推荐同源 Better Auth + Supabase PostgreSQL + Resend + Stripe；供应商能力仍通过内部 UUID 和适配器隔离，未连接真实服务。
- 登录首版推荐 Magic Link、GitHub OAuth 和登录后 Passkey；会话最长 30 天，敏感账号动作要求 10 分钟内重新验证。
- 新增精确会话 contract，拒绝邮箱、令牌、额外字段、过期会话和账户不匹配；客户端只得到内部 UUID、认证方式与过期时间。
- 新增 Stripe 账单投影 contract，隔离 Customer/Subscription/Event ID；权益快照版本 2 显式为 `none/read/write`。
- 试用/active 可写，past_due 7 天和取消/暂停/未支付后 30 天只读；只读状态写入额度为 0。
- 商业提案：14 天无卡试用、Pro USD 5/月或 48/年；现有本地能力继续免费，Team 不出售。
- 删除提案：会话立即撤销，在线账号/密文 24 小时内删除，7 天日备份最多 8 天轮换；恢复码启用前需完整重新输入。
- Pro/缓存 Unit 5 文件 25 项、相关回归共 6 文件 31 项与生产构建 272 页通过；PWA 43 条、11,304,301 字节 target。
- `ravel-api-example.txt` 未读取、未修改、未暂存。

## 风险与锁定边界

- 推荐方案、区域、价格、试用和删除 SLA 仍需产品负责人确认；当前不能安装供应商 SDK、创建云项目或接入真实账号/支付。
- 账号、支付、同步 API 和云记录均未实现；工程契约不能表述为已上线 Pro。
- Better Auth 属于应用内安全依赖，接入时必须锁版本、审计迁移并承担及时升级责任。
- Stripe webhook 不保证顺序；实现必须验签、Event ID 去重并重新读取当前 Subscription。
- E2EE 威胁边界、不同步工具内容、免费本地能力和恢复码不可托管原则保持不变。

## 下一任务目标

由产品负责人确认或调整[供应商与商业提案](pro-provider-decision.md)：Better Auth + Supabase PostgreSQL + Resend + Stripe、新加坡区域、14 天无卡试用、USD 5/月或 48/年、欠费 7 天只读、取消后 30 天只读、在线删除 24 小时及备份最多 8 天。确认后纵向实现账号/会话首版：锁定依赖和环境变量、数据库迁移、Magic Link + GitHub 登录、同源 HttpOnly 会话、账号/设备页、退出与全会话撤销、只读权益 API，以及桌面/移动/axe/缓存/生产验收；支付、同步写入和 Passkey 注册保持后续独立交付。
