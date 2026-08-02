# 区域账号删除作业

本能力只处理账号删除控制面，不读取或执行工具输入、工作流明文、密文正文、恢复码、反馈、草稿、预设或历史。国际区与中国大陆区必须分别部署数据库、作业入口、外部账本、密钥、支付适配器、调度和告警；只共享代码与迁移。

## 在线删除与队列

`POST /api/account/delete` 在最近验证和完整确认短语通过后，以一个数据库事务完成三件事：写入 35 天区域 HMAC 匿名标记、创建不受账号外键级联影响的耐久清理作业、删除账号行。账号行删除会立即级联身份、会话、权益投影和工作流密文；当前设备的本地工作流不删除。

清理作业只在完成前暂存原始账号 UUID 和可选支付 Customer ID，用于支付侧幂等清理。队列表不保存邮箱、工具内容、工作流明文、密文正文、恢复码或会话令牌。作业成功后整行删除；24 小时是运行目标而不是供应商法定记录的保证。

## 外部账本契约

每个区域配置独立 HTTPS 账本。作业以 `PUT`、Bearer Token、`Idempotency-Key: <requestId>` 和 10 秒超时发送严格 JSON：

```json
{
  "schemaVersion": 1,
  "requestId": "UUID",
  "accountHash": "64-character lowercase hex HMAC",
  "deploymentRegion": "global",
  "requestedAt": 0,
  "completedAt": 0,
  "replayUntil": 0
}
```

账本必须返回 HTTP 2xx 和严格的 `{"ok":true,"reference":"<requestId>"}`，响应不超过 2 KiB。账本先成功，作业才调用区域支付适配器；两步都必须按同一请求 UUID 幂等。任何失败都持续指数退避，最长两小时后再试，不丢弃任务。

## 调度、告警与恢复

- 区域调度器至少每分钟以 `POST /api/internal/account-deletions/run` 调用本区域应用，并使用独立的 `ACCOUNT_DELETION_WORKER_SECRET` Bearer Token；接口不接收正文，只返回 `processed`、`completed`、`retried`、`overdue` 聚合计数。
- `overdue > 0` 表示存在请求时间超过 24 小时的队列行，应立即告警；不得在日志或指标中加入请求 UUID、账号 UUID、Customer ID、HMAC 或供应商响应正文。
- 部署前分别执行迁移 001–005，确认账本区域与 `IT_TOOLS_DEPLOYMENT_REGION` 完全一致，并轮换不同的 HMAC、Worker 和账本密钥。
- 备份恢复后保持应用流量关闭，从同区域账本取得仍在重放窗口内的匿名标记，运行删除重放，再验证队列/支付清理和审计证据，最后开放流量。
- 只有两区域各自完成在线删除、账本重复投递、支付已删后重试、24 小时告警和备份恢复重放演练，才能逐区开启生命周期开关。
