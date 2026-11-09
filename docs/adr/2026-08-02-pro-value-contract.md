# ADR-0001：Pro 价值路径与加密工作流同步契约

> 状态：已接受 | 决策日期：2026-08-02 | 最后更新：2026-08-02 | 决策者：产品负责人 / 维护者
>
> 实施状态：V1 已实现，默认关闭，未连接真实数据面（截至 2026-11-09）。
>
> 关联：[ADR 索引](README.md) · [ADR-0002 供应商决策](2026-08-02-pro-provider-decision.md) · [ADR-0003 区域部署](2026-08-02-regional-deployment-readiness.md) · [发布与证据索引](../release-index.md)

## 背景与决策状态

本决策已接受为 Pro/Team 工程基础。首个纵向切片是端到端加密的已保存工作流同步；第二个切片是明确改变数据分类、只处理调用者主动提交 JSON 的 Automation API；Team 首个切片是无内容共享的区域权限治理。账号/会话、账单权益、这些能力、最近验证保护的密钥与账号生命周期、区域耐久删除作业，以及 Automation/Team 区域 HMAC 零停机轮换均已实现并保持配置关闭；真实数据面、外部账本、调度、隐私审计和恢复演练仍阻止公开支持。

首个切片选择“已保存工作流配置的端到端加密同步”，而不是先接支付、自动化或团队功能：

| 候选                     | 决策     | 原因                                                                                         |
| ------------------------ | -------- | -------------------------------------------------------------------------------------------- |
| 加密同步已保存工作流配置 | 选择     | 已有严格、小体积、无工具内容的本地模型；可直接提供跨设备价值并建立账号、权益、密钥和冲突基础 |
| 服务端定时/API 自动化    | 部分选择 | JSON API 已作为第二切片完成独立明文分类；定时、Webhook、任意工具和运行日志仍后置             |
| 团队共享与权限           | 部分选择 | 空间、角色、邀请和元数据审计已完成；内容共享与群组密钥仍后置                                 |
| 只接支付和升级页         | 后置     | 在付费价值可用前收费不能验证产品价值，也会增加退款、税务和权益状态复杂度                     |

现有本地工具、收藏、草稿、预设、历史、文件处理、批处理和本地工作流不得被追溯性收费墙限制。免费用户继续拥有当前全部本地能力；Pro 新增主动开启的跨设备加密同步，以及调用者主动向区域服务器提交 JSON 的受控 Automation API。

## 版本 1 同步范围

唯一允许同步的资源类型是 `encrypted-workflow-sync`：

- 同步：工作流名称、已注册工具 slug 的线性顺序、主文本端口连接。
- 不同步：工具输入、输出、文件、密钥、草稿、预设、历史、运行步骤、剪贴板内容或反馈。
- 明文工作流制品先经过现有严格解析和大小限制，再在浏览器中加密。
- 服务端只接收资源 UUID、所有者 UUID、设备 UUID、版本、更新时间、随机 IV 和密文。
- 墓碑不包含密文，只携带资源、所有者、设备和删除时间。

端到端加密保护云存储或服务端泄露时的工作流配置；它不声称防护同源 XSS、恶意浏览器扩展、已被控制的设备或用户主动导出的恢复码。

## 密钥与恢复

- 客户端用密码学安全随机源生成 256 位账户同步密钥（ASK）；服务端永远不接收明文 ASK。
- 使用 AES-256-GCM、每次加密随机 96 位 IV 和 128 位认证标签。
- AAD 按固定字段顺序绑定契约版本、资源类型、资源 UUID、所有者 UUID、密钥版本、内容版本、算法、更新时间和设备 UUID。
- 浏览器可以把不可导出的 `CryptoKey` 保存在独立 IndexedDB；这只降低意外导出风险，不改变同源脚本可使用该密钥的威胁边界。
- 创建密钥时只向用户显示一次 Base64URL 恢复码。新设备通过用户主动输入恢复码导入，不提供服务端密钥托管。
- 恢复码遗失且所有已授权设备不可用时，旧密文不可恢复。重置密钥要求最近验证和完整确认短语，在同一事务删除旧密文/墓碑、递增服务端密钥纪元并撤销全部会话；旧设备重新登录后仍不能使用旧纪元写入或删除新数据。
- 后续密钥轮换要记录版本、重新加密进度和中断恢复；版本 1 不做静默轮换。

## 写入、冲突与删除

- 服务端为每条记录返回强 ETag。更新必须携带 `If-Match`，创建必须携带 `If-None-Match: *`；缺少前置条件返回 `PRECONDITION_REQUIRED`。
- 陈旧版本返回 HTTP 412 和 `SYNC_CONFLICT`，不执行最后写入者胜出。
- 客户端取得远端记录后本地解密，要求用户选择保留本地、保留远端或另存副本；版本 1 不静默合并工作流图。
- 删除写入无密文墓碑，用于离线设备传播删除；墓碑保留 30 天后硬删除。
- 删除账号时立即撤销会话，并在正式服务上线前锁定同步记录的最长清除时限。账单、反滥用或法定留存必须单独分类，不能复用工作流密文。
- 幂等键与强前置条件必须同时存在；重试不能生成重复资源或覆盖新版本。

## 权益、额度与降级

权益版本 3 声明 `encrypted-workflow-sync` 与 `automation-api`；不能提前暴露定时任务、Webhook 或团队协作为已实现：

| 计划/账单状态                        | 读取 | 写入 |
| ------------------------------------ | ---- | ---- |
| Free / none                          | 否   | 否   |
| Pro 或 Team / trialing、active       | 是   | 是   |
| Pro 或 Team / past_due（7 天内）     | 是   | 否   |
| Pro 或 Team / canceled（退出窗口内） | 是   | 否   |
| Pro 或 Team / canceled（窗口结束）   | 否   | 否   |

- 权益快照升级为版本 3，最长 15 分钟；同步显式携带 `none/read/write` 和只读结束时间，Automation API 只有 `none/write`，客户端声明不能授予权益。
- Pro 同步上限：50 条工作流、每条密文 24 KiB、账户密文总量 2 MiB、每小时 120 次写入。
- Automation API 上限：最多 10 个 90 天 Key；Pro 每 Key 60 次/小时、账号 120 次/小时，Team 每 Key 600 次/小时、账号 1200 次/小时。欠费和取消状态不允许调用。
- 本地工作流仍保持每设备 50 条、每条/导入制品 16 KiB，且不需要登录或付费。
- 账单投影推荐采用 Stripe：签名、去重 webhook 是账单状态来源，事件乱序时重新读取当前 Subscription；欠费 7 天和取消后 30 天只读出口期由服务端投影产生。
- 升级入口只出现在加密同步与 Automation API 这两个真实权益点和独立方案/账号页面；免费本地工具不得出现打断式升级提示。未登录或 Free 用户可进入双语 Pro 方案页，已有 Pro/Team 但因账单、区域或服务状态不可用时不得被提示再次升级。

## 服务端与会话边界

会话实现、供应商适配器和 Cookie 参数以 [ADR-0002](2026-08-02-pro-provider-decision.md) 为准；本节只保留同步、Automation API 和 Team 的服务端边界。

同步 API 最小面为权益快照、带签名游标的同步列表、条件 PUT 和写墓碑的 DELETE。同步记录是不可解释的密文；日志、错误和指标禁止包含恢复码、明文工作流或密文正文。

Automation API V1 只有 `POST /api/v1/tools/json-formatter`。API Key 由浏览器生成并只显示一次，服务端保存区域 HMAC 和安全前缀；调用者明确发送的 JSON 会进入新加坡服务器内存，但输入和输出不写入数据库、日志、历史或同步。数据库只保存请求指纹和用量时间戳。完整请求、配额、删除和启用门槛见 [JSON Automation API V1](../automation-api.md)。

Team spaces V1 只有区域成员与访问治理：空间、角色、七天一次性邀请和 90 天元数据事件。邀请令牌由浏览器生成并只显示一次，服务端只保存区域 HMAC；不存储或共享工具内容、文件、工作流、草稿、预设、历史或 API Key。空间能力由所有者 Team 权益控制，受邀 Free 账号可加入。完整边界见 [Team spaces access governance V1](../team-spaces.md)。

- 写请求限制同站来源并包含 CSRF 防护；所有输入继续使用精确字段和大小校验。
- `/api` 与认证响应不进入 Service Worker 缓存；断网时本地工作流继续可用，同步显示暂停而不阻断编辑，Automation API 明确不可用。
- 身份、PostgreSQL、邮件和账单保持适配器边界，供应商 ID 不得渗入客户端权益或加密资源模型；已确认组合和商业参数见 [ADR-0002](2026-08-02-pro-provider-decision.md)。

跨能力统一错误族为 `INVALID_REQUEST`、`UNAUTHENTICATED`、`ENTITLEMENT_REQUIRED`、`PRECONDITION_REQUIRED`、`SYNC_CONFLICT`、`QUOTA_EXCEEDED`、`RATE_LIMITED`、`EXECUTION_FAILED` 和 `UNAVAILABLE`；具体端点只返回其声明子集。服务端内部错误不得暴露供应商响应或用户数据。

## 已确认决策与下一实施门

产品负责人已确认本 ADR 的同步范围、恢复码完整重新输入、设备撤销、不可恢复的密钥重置流程和免费边界（见上）。供应商组合、价格、试用、备份/删除窗口和区域数据边界分别以 [ADR-0002](2026-08-02-pro-provider-decision.md)、[ADR-0003](2026-08-02-regional-deployment-readiness.md) 为唯一来源，本 ADR 不再重复。

账号/会话、Stripe 账单权益、E2EE 同步、受控 JSON Automation API、Team 权限治理与生命周期 V1 已实现 provider-neutral 适配器、PostgreSQL 迁移、账户界面、短期权益、区域 HMAC、零停机双密钥轮换、事务配额、密文同步和区域耐久清理作业，但尚未连接真实账号、数据库、外部账本、调度器或 Stripe sandbox，所有服务端能力开关默认关闭。下一独立交付需要部署授权与区域凭据，用于逐区迁移、代理/APM 零正文审计、自动化和 Team 并发压力测试、账本归档、HMAC 轮换演练、Stripe/国内支付适配及备份恢复演练；Passkey、定时/Webhook 自动化与 Team 内容共享继续后置。

## 后果

- 免费本地能力不被收费墙限制；同步、Automation API 和 Team 能力必须默认关闭，并分别受权益、区域和人工发布门控制。
- 真实供应商、账本、调度、备份恢复和隐私审计完成前，不提升发布或产品状态；发布证据入口见[发布与证据索引](../release-index.md)。

## 规范依据

- [W3C Web Cryptography Level 2](https://www.w3.org/TR/webcrypto-2/)
- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [OWASP Key Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html)
- [RFC 9110：条件请求与 If-Match](https://www.rfc-editor.org/rfc/rfc9110.html)
