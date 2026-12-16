# 发布候选就绪清单

本文档用于对同一个候选提交形成可复核的 Go/No-Go 结论。它不授权公开部署，也不能用本地通过替代远端、人工或用户试用证据。修复候选中的问题后，应填写新的提交并重跑所有受影响检查。

本清单是[发布与证据索引](release-index.md)中的候选门槛所有者；外部证据字段、区域部署模型和试用协议分别由各自文档维护。

## 候选记录

在开始任何检查前填写本节；所有证据必须对应同一个完整提交哈希。

| 字段                           | 记录                                            |
| ------------------------------ | ----------------------------------------------- |
| 候选提交（完整 SHA）           | 待填写                                          |
| 候选分支 / PR                  | 待填写                                          |
| 检查负责人                     | 待填写                                          |
| 开始日期与时区                 | 待填写                                          |
| Node.js / pnpm 版本            | 待填写                                          |
| Chromium / Safari / macOS 版本 | 待填写                                          |
| 试用结果                       | [首轮用户试用协议](usability-trial-protocol.md) |
| 最终结论                       | 未判定                                          |

证据链接可指向 GitHub Actions、脱敏截图、报告或受控的内部记录。不得上传用户输入、生成的密码、Token、密钥、完整 HAR、浏览器配置文件或包含这些数据的截图。

结果统一填写 `通过`、`失败`、`阻塞` 或 `不适用`；`不适用` 必须说明原因。

先运行 `pnpm deployment:check`，再完成生产构建并运行 `pnpm release:report`。后者会拒绝缺失/过期或不属于同一完整提交的部署/PWA 报告、已跟踪业务改动、调用它的 pnpm 与 `packageManager` 版本不一致或 PWA 硬预算失败，并把完整提交 SHA、分支、Node/pnpm 版本及其证据来源、CI/区域容器契约、部署契约和 PWA 指标写入 `.next/release-candidate-report.json`。报告不会为探测版本再次启动包管理器，避免离线环境在 Corepack 下载处无期限等待；通过 pnpm 脚本调用时记录实际 user agent，直接由 Node 调用时只记录仓库声明值和 `packageManager` 来源，后者不能单独证明本机 pnpm 安装版本。唯一允许的工作树例外是生产构建对 `next-env.d.ts` 路由类型导入所做的精确机械替换，报告会验证并显式记录该路径；其他差异仍然失败。GitHub 的 `CI` 工作流 `quality` 通过 `pnpm verify:ci` 执行单源质量序列，`quality` 与 `Full browser and PWA` 工作流 `browser` 任务上传部署、候选和 PWA 三份报告；CI 显式检出 PR 头 SHA，artifact 名称包含该 SHA，Chromium E2E 在生产构建后运行；`Regional container` 分别实际构建 global/cn 镜像并验证运行身份。报告只证明仓库自动化契约及构建指标，不替代真实镜像仓库 digest、区域探针、人工检查或用户试用。

## 自动化与仓库保护

### 本地质量基线

| 检查                                   | 结果   | 日期 | 证据 / 备注                    |
| -------------------------------------- | ------ | ---- | ------------------------------ |
| `pnpm lint`                            | 未执行 |      |                                |
| `pnpm format:check`                    | 未执行 |      |                                |
| `pnpm test:coverage`，不得降低当前阈值 | 未执行 |      |                                |
| `pnpm deployment:check`                | 未执行 |      | 保存 deployment contract 报告  |
| `pnpm migrations:check`                | 未执行 |      | 保存 migration ledger 报告     |
| `pnpm build`                           | 未执行 |      |                                |
| `pnpm test:e2e`                        | 未执行 |      |                                |
| `pnpm test:e2e:pwa`                    | 未执行 |      |                                |
| `pnpm release:report`                  | 未执行 |      | 绑定完整 SHA；保存 CI artifact |
| PWA 不超过 140 条、16 MiB 和 10 秒安装 | 未执行 |      |                                |
| 区域部署预检为 200 且无 `error` 能力   | 未执行 |      | 不得记录响应凭据或数据库错误   |

区域预检只证明显式配置和迁移存在，调用方式及问题码见[ADR-0003](adr/2026-08-02-regional-deployment-readiness.md)。国际区和中国大陆区必须使用各自的域名、独立 Bearer 密钥和独立报告；任一区域失败不能用另一区域的成功替代。两个区域分别作出 Go/No-Go 结论：中国大陆区可以在反馈、账号、支付等服务端能力保持关闭时先发布纯本地工具，但不能借用国际区的服务端供应商或数据面。

销售启用前还必须人工核对双语 Pro 方案页与 Stripe Price、试用资格、税务/退款文本和实际权益额度一致；中国大陆构建必须显示区域暂不可用且不得出现国际 Stripe 结账入口。Team 未正式批准和配置前只能显示未售治理预览。

### 安全基线与迁移演练（staging）

- [ ] 以 `IT_TOOLS_CSP_MODE=report-only` 部署候选，收集 Turnstile、反馈、Worker、PWA 和代表工具页的 CSP 违规；确认没有意外外部来源后再切 `enforce`。
- [ ] 反馈限流只使用边缘代理覆盖的单一客户端 IP 头；伪造 `X-Forwarded-For` 左侧项不能改变限流键或 Turnstile `remoteip`。
- [ ] internal readiness/cleanup 的 ACL 与限流按区域配置，401/403/429 不泄露配置、IP 或数据库细节。
- [ ] `pnpm migrations:apply -- --dry-run` 在 staging 只读台账；获得审批后才执行 apply 或 baseline。
- [ ] 使用备份或快照恢复隔离库完成一次迁移回滚演练，并把脱敏记录追加到 [数据库迁移台账](database-migrations.md)。

执行后用 `pnpm security:prepare-drill` 生成模板，填写两区脱敏证据并运行 `pnpm security:verify-drill -- --evidence <path>`。字段、两区差异和失败关闭规则见 [Staging 安全演练证据](staging-security-evidence.md)；报告最多输出 `eligible-for-staging-security-manual-approval`，不切换 enforce，也不表示最终 Go。

### 区域镜像供应链（staging）

- [ ] `Regional supply chain` 在 `global` 与 `cn` 区域本地 runner 上分别处理同一完整 SHA；两区使用独立 environment、registry 和签名材料。
- [ ] 两区 registry digest 均为 `sha256:` 固定值，且来自不同的本区仓库；不存在 `latest`、分支名或未固定 tag 的部署引用。
- [ ] 两区 SBOM 与 Trivy JSON artifact 可下载并与证据哈希对应；Trivy 没有 `CRITICAL`/`HIGH` 阻断项。
- [ ] `global` keyless 签名由 GitHub workflow identity 和 Sigstore issuer 验证；`cn` 由区域本地 cosign 公钥验证，不依赖境外 Sigstore。
- [ ] `pnpm supply-chain:verify` 对两区证据输出 `eligible-for-registry-manual-approval`，且报告绑定当前完整 SHA 和两区不可变镜像。
- [ ] PR 的 `regional-supply-chain-*` artifact 只标记为构建证据，未用于 digest、签名或晋级结论。

### 远端质量证据

| 检查                                            | 触发方式          | 运行链接 | 结论   |
| ----------------------------------------------- | ----------------- | -------- | ------ |
| 候选 PR 的 `quality`（`CI` 工作流）             | `pull_request`    | 待填写   | 未验证 |
| `image (global)`（`Regional container` 工作流） | `pull_request`    | 待填写   | 未验证 |
| `image (cn)`（`Regional container` 工作流）     | `pull_request`    | 待填写   | 未验证 |
| `Full browser and PWA / browser` 运行 1         | 待填写            | 待填写   | 未验证 |
| `Full browser and PWA / browser` 运行 2         | 待填写            | 待填写   | 未验证 |
| `Full browser and PWA / browser` 运行 3         | 必须为 `schedule` | 待填写   | 未验证 |

三次完整运行必须连续成功、对应候选提交或其未改变应用代码的后继提交，并至少包含一次定时运行。取消、跳过整个工作流或仅手动重跑失败 job 不计为一次成功运行。

两个 `Regional container` 任务必须各自上传脱敏 smoke 报告，证明本区 health/revision、受保护 readiness 全 disabled、双语 Pro 区域状态和离线资源成立；CI 报告标记为 `ci-local`，只证明构建契约，不能进入晋级。真实发布仍须用同一部署计划和本区域名、registry digest、readiness 密钥重跑，生成 `evidenceMode: "staging"` 报告，并附 CDN/入口层没有跨区回退的证据。PR 同时上传的 SBOM/Trivy artifact 也只证明本地构建镜像，不是 registry digest 或签名证据。

两区真实镜像必须先通过 `Regional supply chain` 推送不可变 digest 并完成 SBOM、漏洞扫描和签名；两区 artifact 下载后用 `pnpm supply-chain:verify` 绑定同一完整 SHA。该命令只输出 `eligible-for-registry-manual-approval`，不替代区域人工批准、切流或最终 Go/No-Go。

真实两区报告必须通过 `deployment:verify-promotion` 与同一份不可变计划绑定；证据中的 origin、revision、区域、13 路覆盖和服务关闭态必须匹配，且结论只能是 `eligible-for-regional-manual-approval`。将 localhost/CI `ci-local` 报告、不同候选 SHA、脱离计划的 staging 报告或被改写的计划用作晋级证据均为失败。

候选报告完成后先运行 `pnpm release:prepare-external`，生成与当前完整 SHA 绑定且故意保持 No-Go 的待填写模板。采集过程中可用 `pnpm release:status-external` 查看五组门槛各自的首个缺口；状态报告不是证据，也不会宣布 Go。远端、区域、人工和试用证据齐备后，按[外部发布证据包](external-release-evidence.md)填写脱敏 JSON，并运行 `pnpm release:verify-external`。该命令要求所有门槛与当前完整 SHA 一致，并通过 `GITHUB_TOKEN`/`GH_TOKEN` 调用 GitHub API 复核 PR 头 SHA、Actions run、后继提交 diff 和分支保护；缺少 Token 或 API 证据不一致时失败关闭，输出结论最多为 `eligible-for-final-manual-go-no-go`。它不替代本文最后的人工 Go/No-Go，也不授权部署、切流或销售。

### 分支保护

由具有 GitHub 仓库管理权限的人员逐项确认，并附设置页脱敏截图或 API 响应摘要。`release:verify-external` 会用 GitHub API 复核必需检查；API 复核不能替代仓库管理员对保护范围和绕过规则的最终确认。

| 分支   | 必需检查                                  | 已启用 | 证据                                                                                                                                                                                                                                                           |
| ------ | ----------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main` | `quality`、`image (global)`、`image (cn)` | 已启用 | 2026-12-16 GitHub API 复核：严格必需检查，PR-only（`required_approving_review_count=0`、`dismiss_stale_reviews=true`），`enforce_admins=true`，禁止强推/删除；`release:verify-external` 只核对三项必需检查，其余保护范围和绕过规则仍由管理员在外部证据包中复核 |

`main` 未启用、无法读取设置、没有证据或未满足 `AGENTS.md` 的 PR 流程规则时，本轮发布结论不得为 Go。

## 人工无障碍检查

检查时使用全新浏览器配置或无扩展隐私窗口，保留系统缩放与默认字体。发现问题后记录页面、复现步骤、预期、实际结果、严重度和脱敏证据。

### Chromium 键盘操作

全程不使用鼠标或触控板。

- [ ] 首页可通过 Tab 到达搜索、语言、主题、收藏和工具链接；焦点顺序符合视觉顺序且始终可见。
- [ ] `Ctrl/Cmd+K` 打开搜索，方向键可选择 JSON 格式化工具，Escape 关闭后焦点回到触发控件。
- [ ] JSON 输入、格式化、输出和连续工作区均可操作；可将结果发送到 YAML 工具并得到对应结果。
- [ ] 连续工作区弹层正确限制焦点，关闭后恢复焦点；草稿、预设和目标工具列表不存在键盘陷阱。
- [ ] 隐私和执行历史弹层可打开、阅读和关闭；确认弹层不会在未确认时执行破坏性操作。
- [ ] 安全生成器的类型、数量、长度、字符组、生成、复制和下载均可操作，错误状态可被定位。
- [ ] 页面在 200% 缩放下没有阻挡核心控件或要求双向滚动才能完成任务。

结果：未执行  
执行人 / 日期：待填写  
证据 / 问题：待填写

### Safari + VoiceOver

- [ ] 首页和工具页具有可理解的页面标题、主标题、地标和语言声明。
- [ ] JSON、安全生成器和连续工作区的输入、选择框、复选框、按钮及只读输出均有明确名称、状态和用途。
- [ ] 搜索、隐私、历史、工作区及覆盖确认弹层会宣告标题和说明，焦点进入弹层并在关闭后返回触发控件。
- [ ] 校验错误会被读出，并能关联到数量、长度、字符组选项或输入内容。
- [ ] 生成和转换完成后，用户能导航到结果并确认其只读状态；复制和下载反馈可理解。
- [ ] 中英文界面至少各完成一次 JSON 与安全生成器代表流程，没有阻断级或严重级问题。

结果：未执行  
执行人 / 日期：待填写  
证据 / 问题：待填写

## 人工隐私与离线检查

使用仅为本次候选生成的合成标记 `ITTOOLS-RC-<短 SHA>-<随机后缀>`。检查前后清除站点数据，不使用真实客户数据、个人信息、Token、密钥或密码。

### 网络与第三方边界

- [ ] 从加载页面到完成 JSON、草稿和安全生成器流程，标记未出现在任何请求 URL、请求头或请求体中。
- [ ] 页面仅加载应用预期的同源资源；没有广告、分析、错误上报或其他第三方脚本。
- [ ] 安全生成器断网后仍使用 Web Crypto 生成；安全随机源不可用时停止并显示错误，不回退到不安全随机数。

### 本地数据边界

- [ ] 普通工具的执行历史和自动草稿默认关闭，首次输入不会自动写入持久化存储。
- [ ] `normal` 草稿只有主动开启后才写入 IndexedDB；刷新可恢复，删除后记录消失，关闭草稿后不再写入。
- [ ] `personal` 草稿开启前显示额外确认；拒绝后不保存，确认后的保存范围与文案一致。
- [ ] `secret` 工具的数据只存在当前会话；刷新或新会话后不恢复，Local Storage、IndexedDB 和 Cache Storage 中均无合成标记或生成结果。
- [ ] CSR 生成器不提供草稿、预设或历史；导入私钥不回显，生成私钥默认隐藏且只有 CSR PEM 可传递到检查器。
- [ ] 自签名证书生成器不提供草稿、预设或历史；导入私钥不回显，生成私钥默认隐藏且只有证书 PEM 可传递到检查器；证书固定为 `CA=false`。
- [ ] 安全预设只包含白名单参数，不包含输入、输出、密码、Token 或自由文本敏感值。
- [ ] 文本结果传递不进入 URL 或持久化存储；目标输入为空时直接应用，非空时必须确认，接受、放弃、过期或刷新后载荷清除。
- [ ] 清除草稿、预设和执行历史后，对应记录从应用界面和底层存储中消失。

### PWA 与离线边界

- [ ] 安装离线包后，中英文首页、全部当前注册工具和离线兜底页可在断网状态打开；注册范围以 `src/lib/tools/registry.ts` 为准。
- [ ] JSON 格式化、安全生成器、密码强度分析、密钥对工作台、X.509 证书检查、PKCS#10 CSR 生成→检查、自签名证书生成→检查、草稿会话边界和工具间传递在离线状态符合预期。
- [ ] 新版本等待用户确认，不因更新自动刷新并丢失未持久化输入。
- [ ] 实际 Cache Storage 条目、体积和安装完成时间未超过 `config/pwa-budget.json` 的硬上限，警戒项已关闭，且缓存中不包含用户输入或生成结果。

隐私关键检查结果：未执行  
执行人 / 日期：待填写  
证据 / 问题：待填写

## 问题分级与复测

| 等级 | 定义                                                                   | 发布处理             |
| ---- | ---------------------------------------------------------------------- | -------------------- |
| 阻断 | 数据泄露、数据丢失、安全边界失效，或核心流程无法完成且无绕行方式       | 必须修复并生成新候选 |
| 严重 | 多数用户无法独立完成核心任务、关键无障碍流程不可用，或隐私说明明显误导 | 必须修复并生成新候选 |
| 一般 | 有绕行方式但造成明显错误、重复操作或理解成本                           | 指定负责人和复测日期 |
| 轻微 | 不影响任务完成的一致性、措辞或视觉问题                                 | 可进入后续排期       |

| 问题 ID | 等级 | 页面 / 场景 | 摘要 | 负责人 | 状态 | 复测证据 |
| ------- | ---- | ----------- | ---- | ------ | ---- | -------- |
| 待填写  |      |             |      |        |      |          |

候选发生代码或依赖变化时，重新运行本地质量、候选 PR CI 和受影响人工检查。涉及存储、Worker、Service Worker、依赖拆分或隐私策略的变化，必须重跑完整隐私与 PWA 清单。

## Go/No-Go 判定

只有下列门槛全部通过才可记录 Go：

| 门槛                                   | 证据                         | 结论   |
| -------------------------------------- | ---------------------------- | ------ |
| 本地质量基线全绿                       | 本文自动化记录               | 未验证 |
| staging 安全基线与回滚演练通过         | `security:verify-drill` 报告 | 未验证 |
| 候选 PR `quality` 检查成功             | GitHub Actions               | 未验证 |
| 国际与大陆 OCI 镜像构建/健康检查成功   | GitHub Actions               | 未验证 |
| 两区 digest/SBOM/扫描/签名证据通过     | GitHub Actions               | 未验证 |
| 三次连续完整运行成功，至少一次定时运行 | GitHub Actions               | 未验证 |
| `main` 分支保护已启用                  | GitHub 设置                  | 未验证 |
| 隐私关键检查 100% 通过                 | 本文人工隐私记录             | 未验证 |
| 没有未解决的阻断或严重问题             | 问题表                       | 未验证 |
| 键盘与 VoiceOver 检查通过              | 本文无障碍记录               | 未验证 |
| 5–8 名目标开发者，中英文各至少 2 名    | 试用汇总                     | 未验证 |
| 三项任务总体独立完成率至少 80%         | 试用汇总                     | 未验证 |
| 任一语言均无重复阻断问题               | 试用汇总                     | 未验证 |

最终结论只能填写：

- `Go：可进入公开发布准备`；或
- `No-Go：保持候选状态`，并列出阻塞项、负责人和复测条件。

结论：未判定  
判定人 / 日期：待填写  
依据与后续动作：待填写
