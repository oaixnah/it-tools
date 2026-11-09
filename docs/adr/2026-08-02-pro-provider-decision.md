# ADR-0002：Pro 供应商、商业状态与删除恢复决策

> 状态：已接受 | 决策日期：2026-08-02 | 最后更新：2026-08-06 | 决策者：产品负责人 / 维护者
>
> 实施状态：账号/会话、Stripe 账单权益、供应商无关的 E2EE 同步、受控 JSON Automation API、Team 权限治理、账号生命周期及区域部署预检 V1 已实现，默认关闭，尚未连接真实服务（截至 2026-11-09）。
>
> 关联：[ADR 索引](README.md) · [ADR-0001 价值契约](2026-08-02-pro-value-contract.md) · [ADR-0003 区域部署](2026-08-02-regional-deployment-readiness.md) · [发布与证据索引](../release-index.md)
>
> 价格和供应商能力会变化，接入前必须再次核对官方页面。

## 推荐结论

首发推荐组合为：

- **Better Auth（同源 Next.js 服务内）**：管理账号、会话、邮箱 Magic Link、GitHub OAuth 和已登录用户的 Passkey 注册；会话记录保存在项目数据库。
- **Supabase Pro 的 PostgreSQL（仅数据库）**：保存内部账号 UUID、会话、Passkey 公钥、账单投影、幂等事件、密文工作流/墓碑、Automation API Key HMAC/用量时间戳，以及 Team 空间/成员/邀请 HMAC/权限事件；不使用 Supabase Auth，不保存 Automation API 输入输出或 Team 内容。
- **Resend**：复用现有已验证发件域名发送 Magic Link 和账户安全通知；不建立营销联系人或广播。
- **Stripe Billing + Checkout/Customer Portal**：成为订阅、发票和支付状态的外部事实来源；内部权益只由验签、去重后的 webhook 投影产生。

该组合让客户端只看内部 UUID、短期权益和密文，不看 Supabase/Stripe ID、会话令牌、邮箱或 webhook 内容。身份、数据库、邮件和账单通过适配器隔离，可逐项迁移。

## 部署区域边界

区域模型、预检和晋级门以 [ADR-0003](2026-08-02-regional-deployment-readiness.md) 为唯一来源；本节只保留供应商与数据平面选择。

- 首发国际区使用新加坡 PostgreSQL；账号创建时固定所属部署，不根据 IP 静默迁移。
- 中国大陆区待运营主体、ICP/适用许可和国内供应商就绪后独立部署应用、PostgreSQL、邮件、验证、支付、反馈、备份和日志；香港或新加坡不描述为大陆区。
- 两区共用代码、迁移和内部契约，但账号、会话、权益、反馈、工作流密文、Automation API Key/HMAC、用量、区域密钥和请求处理均不共用，首版不提供跨区统一登录或自动同步。
- 需要迁移时采用用户显式发起的导出、确认、导入和原区删除；端到端加密密文也不作为绕开数据区域边界的依据。
- 当前 PostgreSQL、邮件和反馈已通过适配器与环境隔离；反馈配置、API、帮助页与预检共同绑定区域，国际区使用 Turnstile/Upstash/Resend，中国大陆区在国内适配器完成前失败关闭且不跨区转发。国际支付使用 Stripe，中国大陆支付供应商留待独立任务确认。
- 每一区域使用独立 Bearer 密钥调用区域部署预检，只检查本区严格配置与迁移 001–007；调用方式、失败关闭和晋级门见 [ADR-0003](2026-08-02-regional-deployment-readiness.md)。预检成功不能替代供应商、备份、代理和合规演练。

## 方案比较

| 方案                                              | 身份体验                                              | 会话边界                                                          | 数据与迁移                               | 运营复杂度                               | 结论             |
| ------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------- | ---------------- |
| Better Auth + Supabase Postgres + Resend + Stripe | Magic Link、GitHub、Passkey；UI 自有                  | 同源，生产 Cookie 默认 `HttpOnly`/`Secure`，可保持现有 BFF 边界   | 标准 Postgres 表和内部 UUID；密文可导出  | 需要维护 Auth Schema、升级和安全补丁     | **推荐**         |
| Supabase Auth + Postgres + Stripe                 | 邮箱、OTP、OAuth、SSO 完整；未把 Passkey 作为首发能力 | 官方 SSR 流程要求浏览器读取刷新令牌，与已锁定的 HttpOnly 会话冲突 | 数据集中，RLS 与 Auth 集成紧             | 供应商最少，但需要放宽会话威胁边界       | 不选             |
| Clerk + 托管 Postgres + Stripe                    | 最快获得托管 UI 和 Passkey                            | Clerk 短期 JWT/前端 SDK 模型，需要重新审计 Cookie、代理和缓存边界 | 身份数据与应用数据分属供应商，迁移面更大 | 身份运维最低，供应商与账单映射更多       | 备选             |
| Better Auth + 自管 Postgres + Stripe              | 与推荐方案相同                                        | 与推荐方案相同                                                    | 控制最大                                 | 备份、补丁、可用性、删除证明都由团队承担 | 当前团队规模不选 |

关键证据：Better Auth 文档说明生产 Cookie 默认 `HttpOnly` 和 `Secure`，并提供 WebAuthn Passkey 插件；Supabase Auth 官方高级 SSR 指南则说明浏览器侧需要访问刷新令牌，因此不建议把 Cookie 设为 HttpOnly。Supabase 仍适合作为标准 PostgreSQL：Pro 当前从每月 25 美元起，包含 7 天日备份；首发使用新加坡区域，正式创建项目前再次根据目标用户分布确认。

## 登录与会话首版

- 登录方式：邮箱 Magic Link、GitHub OAuth；Passkey 只能在一次已验证登录后注册，不做 Passkey-first 开户。
- 账号主键：应用生成 UUID；供应商 subject、邮箱和 GitHub 标识只存在服务端身份表，不进入权益或同步载荷。
- 会话：同源 `Secure`、`HttpOnly`、`SameSite=Lax` Cookie；最长 30 天，可按设备列出和撤销。
- Magic Link、OAuth state 和 Passkey challenge 必须单次使用并有短过期时间；回调仅允许配置的同站路径。
- 删除账号、重置同步密钥、撤销其他设备和变更登录邮箱要求最近 10 分钟内重新验证。
- 认证路由、账号页、权益、同步和 Automation API 固定 `private, no-store`，不使用 ISR，不进入 CDN 或 Service Worker 缓存。
- 首发不支持密码、短信、匿名升级、账户合并、SAML、SCIM 或组织登录。

## 商业提案

以下首发边界已获产品负责人确认，但不是已公开价格；上线前仍需复核税费、支付成本和展示文案：

| 项目     | 推荐值                                                               |
| -------- | -------------------------------------------------------------------- |
| Pro 月付 | USD 5 / 月                                                           |
| Pro 年付 | USD 48 / 年（相当于 8 折）                                           |
| 试用     | 每个已验证账号一次，14 天，不要求付款方式，不自动扣费                |
| 首发权益 | 以 [ADR-0001](2026-08-02-pro-value-contract.md) 的权益与额度表为准   |
| 取消     | 默认当前周期结束时取消；周期内保持读写，不自动按比例退款             |
| 欠费     | 最多 7 天只读并引导更新付款方式；Stripe 重试结束后转为取消/未支付    |
| 退出窗口 | 取消、未支付或暂停后 30 天只读和导出，不允许新写入                   |
| Team     | 不出售；区域角色治理已完成，内容共享、群组密钥、生产验证和定价仍待决 |

无卡试用由服务端记录“已使用试用”，不能通过删除 Stripe Customer 或重复 OAuth 身份重新获得。试用结束关闭云同步写入和 Automation API；所有本地工具和本地工作流继续可用。Stripe 当前按 Billing 交易量收费，支付手续费因注册地区和支付方式变化，定价复核必须同时计算固定支付手续费对低客单月付的影响。

## Webhook 与权益状态

1. webhook 先用原始请求体验证 Stripe 签名，再按 Event ID 去重。
2. 不依赖事件到达顺序；收到订阅事件后重新读取当前 Subscription，再在数据库事务中写入最新投影和递增 revision。
3. Stripe Customer、Subscription 和 Event ID 只保存在服务端账单表；客户端权益不包含这些 ID。
4. Checkout/Portal 创建请求使用内部操作 UUID 作为 Stripe 幂等键；客户端价格 ID 或计划声明不能直接授予权益。
5. 权益 API 从内部投影派生最多 15 分钟快照：`trialing/active → write`，`past_due → read`，取消出口期 → `read`，其余 → `none`。
6. webhook 处理失败返回非 2xx 以便 Stripe 重试；日志只记录内部 request ID、Event ID 哈希、结果码和耗时。

Stripe 明确说明订阅活动是异步的、webhook 不保证事件顺序，并要求验证签名；内部投影和短期快照因此不能直接信任客户端 JWT claims。

当前 V1 已锁定 `stripe@22.3.2` 及其 `2026-06-24.dahlia` API 形状；服务端从环境白名单选择月/年价格，并在结账前验证为有效的 USD 5/月或 USD 48/年固定 Price。Checkout/Portal 使用内部操作 UUID 幂等并限制为同源 POST。Webhook 限制 256 KiB 原始正文，先验签再用 Event ID 原子认领，重复完成事件直接确认，处理中事件要求 Stripe 重试；订阅事件一律重新读取当前 Subscription，未知价格投影为无权限状态。每账号 Checkout 为 5 次/10 分钟、Portal 为 10 次/10 分钟，Event 去重记录在处理请求时清理 90 天前完成项。销售开关默认关闭，在加密同步价值可用且生产门槛完成前不能创建收费。

## 恢复码体验

密钥生成、恢复码语义和重置安全边界以 [ADR-0001](2026-08-02-pro-value-contract.md) 为准；本节只保留面向用户的体验实现。

- 第一次开启同步时在本地生成账户同步密钥和恢复码；服务器只在用户完成确认后接受第一条密文。
- 页面提供“下载恢复码”和“复制”两个动作，并要求用户完整重新输入恢复码后才能启用同步；不读取剪贴板验证。
- 恢复码页面明确说明：维护者无法找回；遗失恢复码且没有已授权设备时，旧云端工作流不可恢复。
- 新设备先登录账号，再手动输入恢复码；成功解密一个受控验证制品后才开始拉取其余记录。
- 重置需要最近 10 分钟重新验证和完整确认短语；服务端在同一事务递增密钥纪元、删除旧密文/墓碑并撤销全部会话，当前浏览器清除旧同步密钥但保留本地工作流。所有同步写入与删除都绑定服务端纪元，旧设备重新登录后也不能复活旧密钥数据。

## 数据分类、删除与备份

| 数据                                        | 位置                         | 正常保留                   | 删除                                                   |
| ------------------------------------------- | ---------------------------- | -------------------------- | ------------------------------------------------------ |
| 内部账号 UUID、邮箱、身份关联、Passkey 公钥 | PostgreSQL                   | 账号存在期间               | 身份数据即时删除；UUID 仅在受限清理队列保留至作业完成  |
| 会话、限流 IP 与 User-Agent                 | PostgreSQL + HttpOnly Cookie | 最长 30 天                 | 登出/撤销即时失效；账号删除立即全部撤销                |
| Stripe 外部 ID、状态投影、Event 去重记录    | PostgreSQL                   | 订阅期间；去重记录 90 天   | 投影即时删除；Customer ID 在队列保留至 24 小时目标清理 |
| 工作流密文                                  | PostgreSQL                   | 有权益期间                 | 退出窗口结束或账号删除时随账号事务硬删除               |
| 删除墓碑                                    | PostgreSQL                   | 30 天                      | 传播窗口结束后硬删除                                   |
| Automation API Key HMAC、前缀与时间         | PostgreSQL                   | Key 最长 90 天             | 撤销即失效；账号删除时随账号事务硬删除                 |
| Automation 请求指纹与用量时间戳             | PostgreSQL                   | 幂等 24 小时；用量 24 小时 | 定期清理；账号删除时随账号事务硬删除                   |
| Automation API JSON 输入与输出              | 区域服务器内存               | 仅请求执行期间             | 不写数据库、日志、历史、同步或 PWA 缓存                |
| Team 空间、成员、邀请 HMAC、权限事件        | PostgreSQL                   | 空间存在期间；事件 90 天   | 成员删除级联/匿名化；所有者删除时空间及事件级联删除    |
| Magic Link 和安全邮件                       | Resend                       | 供应商当前邮件保留边界     | 由供应商政策控制并在隐私说明披露                       |
| 备份                                        | Supabase Pro 日备份          | 当前 7 天                  | 在线删除后最多 8 天离开正常备份轮换                    |

账号删除要求最近验证与完整确认短语；服务端在同一数据库事务写入区域 HMAC 匿名标记与耐久清理作业，再级联删除在线账号、全部会话、权益投影、工作流密文、Automation API Key 和用量指纹，当前设备本地工作流不删除。清理作业先把不含邮箱、原始账号 ID、供应商 ID、密文或 Automation JSON 的匿名标记幂等投递到同区域独立账本，再幂等删除支付 Customer；失败持续指数退避，24 小时积压由聚合指标告警。仅在作业完成前，原始账号 UUID 和 Customer ID 暂存在同区域受限队列表。匿名标记保留 35 天，灾难恢复后必须先从账本重放、再开放流量。真实账本、区域调度器、真实备份和 Stripe 尚未连接，因此生命周期开关继续关闭。Stripe、支付机构及法定账务留存不承诺与应用数据库同步删除，必须在确认页和隐私政策单独披露。Automation API 的独立边界见 [JSON Automation API V1](../automation-api.md)，删除运维契约见[区域账号删除作业](../account-deletion-operations.md)。

## 成本与上线门槛

- 固定基础成本按当前公开价估算：Supabase Pro 25 美元/月；Resend 低量可使用免费 3,000 封/月、100 封/日，超过后 Pro 当前 20 美元/月起。
- Stripe Billing 当前按 Billing 量收取 0.7%，另有支付处理费；必须以商户注册地区的实际价目为准。
- 首发不用 PITR：Supabase 当前 PITR 7 天约 100 美元/月，远高于小体量密文配置的风险收益；改用 7 天日备份、每日逻辑导出和恢复演练。
- 生产上线前必须完成：本区部署预检、供应商 DPA/区域确认、域名和邮件信誉、Webhook sandbox、备份恢复与删除重放演练、Cookie/CSRF/缓存测试、Automation API 代理/APM 零正文审计和并发压力测试、价格与退款文案审阅。

## 后果

- 身份、数据库、邮件和账单保持适配器边界，供应商 ID 不进入客户端权益或加密资源模型；两区供应商、密钥和数据平面不共用。
- 真实供应商、外部账本、调度器、备份恢复和合规演练完成前，所有服务端能力保持配置关闭；发布证据入口见[发布与证据索引](../release-index.md)。

## 官方依据

- [Better Auth Cookie](https://better-auth.com/docs/concepts/cookies)
- [Better Auth Passkey](https://better-auth.com/docs/plugins/passkey)
- [Supabase Auth SSR 高级指南](https://supabase.com/docs/guides/auth/server-side/advanced-guide)
- [Supabase 区域](https://supabase.com/docs/guides/platform/regions)
- [Supabase 定价](https://supabase.com/pricing)
- [Supabase 数据库备份](https://supabase.com/docs/guides/platform/backups)
- [Resend 定价](https://resend.com/docs/knowledge-base/what-is-resend-pricing)
- [Stripe Billing 定价](https://stripe.com/billing/pricing)
- [Stripe 订阅 Webhook](https://docs.stripe.com/billing/subscriptions/webhooks)
- [Stripe Webhook 签名与事件顺序](https://docs.stripe.com/webhooks)
- [Stripe 幂等请求](https://docs.stripe.com/api/idempotent_requests)
