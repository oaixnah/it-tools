# 区域部署预检

`GET /api/internal/deployment-readiness` 是国际区与中国大陆区各自独立的配置和数据库迁移预检入口。它只读取环境配置是否成形，并用 `to_regclass` 检查已启用能力需要的迁移 001–007；不读取业务表行、用户输入、反馈正文、工作流、密文、API Key、邀请令牌、邮箱或供应商响应。

## 鉴权与响应

每一区域配置独立、至少 32 字符且不与其他应用密钥复用的 `DEPLOYMENT_READINESS_SECRET`。监控凭据轮换时，新凭据放入当前变量，旧凭据暂存 `DEPLOYMENT_READINESS_SECRET_PREVIOUS`；端点在重叠期接受两者，新监控稳定后移除上一值。

请求不带正文：

```http
GET /api/internal/deployment-readiness HTTP/1.1
Authorization: Bearer <regional-readiness-secret>
```

鉴权失败返回 `401 UNAUTHORIZED`，独立密钥未配置或内部探针异常返回 `503 UNAVAILABLE`。所有响应固定为 `private, no-store`。鉴权成功后，报告只包含区域、检查时间、固定能力 ID、`disabled | ready | error` 状态和稳定问题码；不包含环境变量名对应的值、URL、主机名、数据库错误、表内容或凭据。

`200` 表示本次显式配置的能力通过静态配置和迁移检查；`503` 表示至少一项显式配置错误、数据库不可达或迁移缺失。未启用能力显示 `disabled`，不会阻断纯本地工具部署。这个结果不是公开发布的 Go 结论，也不证明外部供应商可达、并发安全、代理零正文、备份恢复、密钥轮换或人工隐私检查已经完成。

## 能力与迁移

| 能力                      | 配置就绪后检查的迁移 |
| ------------------------- | -------------------- |
| `feedback`                | 无数据库迁移         |
| `auth`                    | 001                  |
| `billing`                 | 001–002              |
| `workflow-sync`           | 001–004              |
| `account-lifecycle`       | 001、004             |
| `account-deletion-worker` | 001、004–005         |
| `automation-api`          | 001–002、006         |
| `team-spaces`             | 001–002、007         |

任一迁移中有一个预期表或序列缺失，就返回对应的 `MIGRATION_00N_MISSING`。数据库连接失败或五秒内没有完成检查统一返回 `DATABASE_UNAVAILABLE`，不把 PostgreSQL 错误详情带入响应。

## 区域失败关闭

- `IT_TOOLS_DEPLOYMENT_REGION` 必须明确为 `global` 或 `cn`；无效值返回 `REGION_INVALID`。
- 国际区可以按既定适配器配置 Resend、Turnstile、Upstash、GitHub 和 Stripe。
- 中国大陆区当前只允许本地能力通过预检。若配置现有国际反馈/身份/支付供应商，或开启当前仅国际区实现的 Automation/Team/删除 Worker，返回 `PROVIDER_NOT_ALLOWED_IN_REGION`。待国内适配器实现并通过独立合规任务后再修改此门禁，不能用国际变量绕过。
- `FEATURE_FLAG_INVALID` 表示开关不是空值、`true` 或 `false`；`CONFIG_INVALID` 表示显式启用的能力无法形成严格服务端配置；`DEPENDENCY_UNAVAILABLE` 表示其身份、账单或生命周期依赖尚未就绪。
- `SALES_REQUIRES_WORKFLOW_SYNC` 防止在首个付费价值尚未启用时单独打开销售开关。

部署时先保持功能开关关闭并执行预检，再逐项应用迁移和供应商配置。每开启一项能力都重新检查，只有报告稳定、真实演练和[发布候选就绪清单](release-readiness-checklist.md)全部通过后，才可单独作出该区域的上线决定。
