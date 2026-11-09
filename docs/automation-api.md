# JSON Automation API V1

> 状态：代码、迁移、账户页和本地验收已实现；开关默认关闭，未连接真实区域数据库、身份或 Stripe sandbox，不代表已公开可用。

## 范围与区域

- V1 只有 `POST /api/v1/tools/json-formatter`，支持 `format`、`minify`、`validate`、`sort` 和 `repair`。
- 当前只允许 `global` 部署启用，数据面位于新加坡；中国大陆区等待独立主体、域名、数据库、密钥、邮件、验证和国内支付权益，不能复用国际区配置。
- 交互式 JSON Formatter 仍完全免费并在浏览器本地处理。Automation API 是单独、主动调用的 Pro 服务端能力。

## 数据分类与保留

Automation API 与 E2EE 工作流同步的边界不同：调用者明确发送的 JSON 明文会进入所属区域的 Next.js 服务器内存。服务器执行确定性转换后直接返回结果：

- 不把输入、输出、Authorization、原始 API Key 或转换错误片段写入 PostgreSQL、日志、历史、同步或 PWA 缓存；
- PostgreSQL 只保存 API Key 的区域 HMAC、安全显示前缀、创建/到期/撤销/最近使用时间，以及请求幂等指纹和用量时间戳；
- 错误只返回稳定错误码和无内容位置/类型，不回显输入；
- 账号删除通过外键级联立即删除 API Key、幂等指纹和用量事件；备份与区域删除恢复边界沿用账号数据政策。

任何日志、追踪、APM 或错误上报接入都必须先证明会移除请求体、响应体和 `Authorization`。

## API Key 生命周期

1. 已登录且最近十分钟内完成验证的 Pro/Team `trialing` 或 `active` 账号在账户页创建 Key。
2. 浏览器生成 UUID 与 256 位随机 secret，只把创建请求发送给同源管理 API。
3. 完整 Key 形如 `itt_v1_<uuid>_<base64url-secret>`，只在当前页面内存中显示一次，可复制或下载，不写入 Local Storage、Session Storage、IndexedDB、历史或同步。
4. 服务端只保存 `HMAC-SHA-256(AUTOMATION_API_KEY_SECRET, token)`；Key 最长 90 天，最多 10 个有效 Key。
5. 撤销要求最近验证并立即失效；原始 Key 无法恢复，只能重新创建。

`AUTOMATION_API_KEY_SECRET` 是每区域独立的当前密钥，至少 32 字符。`AUTOMATION_API_KEY_SECRET_PREVIOUS` 可在轮换期间保存上一个密钥；两者必须不同。新 Key、请求指纹和幂等记录始终使用当前密钥，验证同时接受当前与上一个密钥。旧 Key 成功执行或幂等重试时会在事务内升级为当前 HMAC，不需要数据库迁移或重新向用户显示 Key。完整步骤见[区域 HMAC 零停机轮换](adr/2026-08-02-regional-hmac-rotation.md)。

## 请求与响应

请求头：

```http
Authorization: Bearer itt_v1_<uuid>_<secret>
Content-Type: application/json
```

请求体严格限制为以下字段，UTF-8 `input` 最大 64 KiB，整个 JSON 请求最大 72 KiB：

```json
{
  "schemaVersion": 1,
  "requestId": "00000000-0000-4000-8000-000000000001",
  "operation": "format",
  "input": "{\"ok\":true}"
}
```

成功响应：

```json
{
  "schemaVersion": 1,
  "ok": true,
  "reference": "00000000-0000-4000-8000-000000000001",
  "replayed": false,
  "result": {
    "format": "json",
    "output": "{\n  \"ok\": true\n}",
    "warnings": []
  }
}
```

同一个 Key 重试相同 `requestId` 和相同请求会重新执行确定性转换但不重复计费；同一 `requestId` 携带不同操作或输入返回 `INVALID_REQUEST`。输出最大 256 KiB。

## 权益、配额与错误

| 计划                 | 有效 Key | 每 Key / 小时 | 每账号 / 小时 |
| -------------------- | -------: | ------------: | ------------: |
| Free、欠费、取消     |        0 |             0 |             0 |
| Pro active/trialing  |       10 |            60 |           120 |
| Team active/trialing |       10 |           600 |          1200 |

滚动小时额度在 PostgreSQL 内按账号事务锁串行预留，避免多个 Key 并发绕过账号总量。429 返回 `Retry-After`。统一错误为：

写权益结束后 Key 立即不能执行，但已登录账号无需重新订阅，仍可列出并撤销旧 Key。

- `INVALID_REQUEST`（400）
- `UNAUTHENTICATED`（401）
- `ENTITLEMENT_REQUIRED`（403）
- `RATE_LIMITED`（429）
- `EXECUTION_FAILED`（422）
- `UNAVAILABLE`（503）

所有管理与执行响应都使用 `private, no-store`。管理写请求要求同源；执行端点按 Bearer Key 认证，不使用浏览器会话 Cookie。

## 启用门槛

生产区必须先完成迁移 `006-automation-api.sql`，并同时配置完整区域身份、Stripe 账单、`IT_TOOLS_AUTOMATION_API_ENABLED=true` 和独立 `AUTOMATION_API_KEY_SECRET`。轮换期还需配置该区域自己的 `AUTOMATION_API_KEY_SECRET_PREVIOUS`。此外必须完成：

- 真实 PostgreSQL 并发限流与幂等压力测试；
- 代理/CDN/APM 的请求体、响应体和 Authorization 零记录审计；
- 按运行手册演练 HMAC 密钥轮换并验证 Key 到期告警；
- 国际区隐私说明和删除/备份恢复验证；
- 中国大陆区独立支付权益与合规评审（若启用）。
