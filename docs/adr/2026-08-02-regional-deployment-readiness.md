# ADR-0003：区域部署预检与晋级模型

> 状态：已接受 | 决策日期：2026-08-02 | 最后更新：2026-08-06 | 决策者：产品负责人 / 维护者
>
> 实施状态：双区域部署契约、预检、OCI 构建和晋级校验已实现；真实 registry/digest、staging 域名、区域探针和回滚演练未执行（截至 2026-11-09）。
>
> 关联：[ADR 索引](README.md) · [ADR-0002 供应商决策](2026-08-02-pro-provider-decision.md) · [ADR-0004 HMAC 轮换](2026-08-02-regional-hmac-rotation.md) · [发布与证据索引](../release-index.md)

`GET /api/internal/deployment-readiness` 是国际区与中国大陆区各自独立的配置和数据库迁移预检入口。它只读取环境配置是否成形，并用 `to_regclass` 检查已启用能力需要的迁移 001–007；不读取业务表行、用户输入、反馈正文、工作流、密文、API Key、邀请令牌、邮箱或供应商响应。

## 双区域发布模型

两个区域复用同一套应用代码和本地工具协议，但使用完全独立的域名、环境配置、服务端数据面、密钥、供应商账号、监控和发布结论。客户端不得自动跨区回退，服务端数据也不得跨区复制；区域选择应由部署域名确定，而不是依据用户输入或工具内容动态推断。

| 边界                               | 国际区（`global`）                        | 中国大陆区（`cn`）                                 |
| ---------------------------------- | ----------------------------------------- | -------------------------------------------------- |
| 本地工具与 PWA                     | 同一版本，在浏览器本地处理                | 同一版本，在浏览器本地处理                         |
| 域名与 CDN                         | 国际区独立域名/源站                       | 大陆区独立域名/境内合规 CDN 与源站                 |
| 反馈                               | 可使用已批准的 Turnstile、Upstash、Resend | 国内适配器完成前关闭；不可转发到国际区             |
| 账号、同步、支付、Automation、Team | 仅在本区依赖与演练通过后逐项开启          | 国内身份、数据库、支付、密钥和运营面独立完成前关闭 |
| 数据与密钥                         | 仅保留在国际区数据面                      | 仅保留在大陆区数据面                               |
| 发布判定                           | 独立报告与 Go/No-Go                       | 独立报告与 Go/No-Go；可先只发布纯本地能力          |

DNS 或入口层只能把用户带到对应区域域名，不能把失败的写请求静默转发到另一地区。需要跨区访问时由用户显式切换站点，并按目标区域重新建立账号或提交反馈；本轮不提供跨区账号、草稿、工作流或团队同步。

反馈运行时通过稳定适配器接口选择验证、匿名限流和投递实现。当前唯一具名适配器为国际区的 Turnstile/Upstash/Resend，只有 `IT_TOOLS_DEPLOYMENT_REGION=global` 且服务端与公开 Site Key 完整时，帮助页才显示可提交表单。`cn` 构建即使误配全部国际变量，API 也会在发出任何供应商请求前返回不可用，帮助页明确国内适配器尚未接入且不会跨区转发；接入国内供应商必须新增独立适配器、环境变量、数据流说明和验收，不能复用国际密钥或端点。

## OCI 制品与晋级

运行平台统一为 Node 24 OCI standalone 容器，但两区必须在本区受控构建环境从同一个 40 位完整提交分别构建，并推入不同的本区镜像仓库。`Dockerfile` 固定非 root 用户、端口 3000、公开健康探针和启动前区域门禁；`config/deployment-regions.json` 是运行平台、探针、功能开关和区域模式的机器契约。镜像仓库、运行平台账号和制品供应链不跨区共用。

部署只接受带 `sha256:` digest 的不可变镜像引用。`pnpm deployment:plan` 要求两个独立 HTTPS 域名、两个不同的本区镜像仓库、同一完整提交，以及各区独立的旧稳定 digest；没有旧镜像时必须显式声明首次部署。生成计划不含密钥，并固定 `crossRegionFallback: false` 与 `crossRegionDataSync: false`。完整构建、探针、晋级和回滚步骤见[双区域 OCI 运行手册](../../deploy/README.md)。

公开 `GET/HEAD /api/health` 只证明容器启动契约、区域和完整 revision，失败时不返回配置细节。它不能替代下方受 Bearer 保护的配置/迁移 readiness；上线必须先零流量验证两者，再执行本区 smoke test 和人工批准。失败只回滚当前区域到计划中的旧 digest，首次部署没有旧制品时关闭入口，禁止临时跨区转发。

PR 的 `Regional container` 矩阵会分别构建 global/cn 镜像，生成固定 CI 示例 origin 的部署计划，并以 `REGIONAL_SMOKE_PLAN` 运行 `pnpm deployment:smoke`。它要求 readiness 未授权返回 401、授权后所有服务能力保持 disabled；验证中英文首页、帮助、Pro、离线目录、Manifest 和 Service Worker 共 13 条路径，并拒绝任何对侧 origin。global 只能显示销售关闭的方案预览，cn 只能显示大陆 Pro 暂不可用和免费入口；区域报告不含 Bearer 密钥。CI 报告明确标记为 `ci-local`，只能证明构建契约，不能作为生产或晋级证据。

真实两区 smoke 必须以同一不可变部署计划运行，并生成 `evidenceMode: "staging"` 报告。报告记录公开 origin；校验器要求区域、完整 revision、计划 origin、完整 13 路覆盖和关闭态完全一致，并拒绝任何被修改的计划、`ci-local` 报告、脱离计划的 HTTPS 报告或跨区标记。产物只表示可以进入区域人工批准，不替代 CDN/入口网络证据、逐步切流、回滚或最终 Go/No-Go。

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

部署时先保持功能开关关闭并执行预检，再逐项应用迁移和供应商配置。每开启一项能力都重新检查，只有报告稳定、真实演练和[发布候选就绪清单](../release-readiness-checklist.md)全部通过后，才可单独作出该区域的上线决定。

## 后果

- 两个区域分别构建、晋级和回滚；任一区域失败不能用另一区域成功替代，也不能跨区回退或同步数据。
- CI 示例域名和本地 smoke 只证明构建契约；真实发布必须使用本区域名、不可变 digest 和独立 readiness 密钥重新采集证据。
