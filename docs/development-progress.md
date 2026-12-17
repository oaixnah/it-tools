# IT Tools 开发进度与路线图

> 本文档只记录当前实现、质量证据、活跃风险和近期路线。当前未提交工作的恢复入口是[当前开发交接](active-development.md)，长期范围见[产品蓝图](product-blueprint.md)，候选排序见[路线图决策框架](roadmap-decision-framework.md)，详细完成记录见默认不读取的[开发历史归档](development-history.md)。

## 项目快照

| 项目     | 当前值                                                   |
| -------- | -------------------------------------------------------- |
| 最近更新 | 2026-12-17                                               |
| 发布阶段 | 尚未公开发布                                             |
| 当前主线 | 工具开发与维护；框架层重构                               |
| 最近完成 | 框架重构 WP-11 i18n 所有权集中（Web API 四工具文案分段） |
| 下一交付 | WP-11 后续分段（其余工具与页面内联双语文案）；随后推进   |

项目不使用整体完成百分比，也不用单一“完成”混淆实现、验证、发布和产品价值。

| 维度 | 当前判定                                                        |
| ---- | --------------------------------------------------------------- |
| 实现 | 本地工作流、三个通用二进制批次、账号/账单、E2EE 与服务端治理 V1 |
| 验证 | 批次契约、桌面/移动/axe、隐私、构建与生产 PWA 通过              |
| 发布 | 候选；尚未形成 Go/No-Go 结论                                    |
| 产品 | 未验证；目前只有假设与内部证据                                  |

没有目标用户证据时，产品状态不得提升为“试用验证”或“真实使用验证”。

## 当前能力

### 工具覆盖

工具数量、分类、端口和关系以 `src/lib/tools/catalog/` 为目录数据权威来源，`src/lib/tools/registry.ts` 保留查询与兼容门面；本表只记录当前阶段的覆盖判断。

| 蓝图分类         | 当前口径                       | 当前能力摘要                                                                    | 产品证据       |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------------- | -------------- |
| 数据格式与转换   | 当前阶段覆盖完成；蓝图部分覆盖 | 格式互转、Schema/Mock、查询转换、模型生成、表格工作流、Diff/Patch               | 假设与内部验证 |
| 文本与代码       | 当前阶段覆盖完成；蓝图部分覆盖 | 文本处理、统计、正则、Diff、格式化、Markdown、生成、Unicode、冲突辅助           | 假设与内部验证 |
| 编码与解码       | 当前阶段覆盖完成；蓝图部分覆盖 | Base、邮件、URL、Punycode、JOSE/JWS、转义、序列化、压缩                         | 假设与内部验证 |
| 生成器与密码学   | 部分实现；蓝图部分覆盖         | 安全生成、Hash/HMAC/Checksum/SRI、OTP、AES-GCM、密钥、签名、X.509、CSR、PEM/DER | 假设与内部验证 |
| 日期、数字与计算 | 部分实现；蓝图部分覆盖         | 时间日期、数字表示、单位换算、数学与网络计算                                    | 假设与内部验证 |
| Web 与 API       | 部分实现；蓝图部分覆盖         | HTTP/Cookie、缓存/CORS、URL/请求检查及 Fetch/Axios/Python/Go/Java 代码生成      | 假设与内部验证 |
| 网络、域名与安全 | 部分实现；蓝图部分覆盖         | IPv4/IPv6 严格解析、规范表示、静态类别、CIDR、掩码、范围与主机数量              | 假设与内部验证 |
| 数据库与 DevOps  | 部分实现；蓝图部分覆盖         | 五方言连接串检查、单表 DDL、结构化数据 INSERT 与 DevOps 配置本地分析            | 假设与内部验证 |
| 站长与 SEO       | 当前模块完成；蓝图部分覆盖     | Meta/社交标签、JSON-LD、robots.txt、Sitemap、Manifest 与本地图标资产生成        | 假设与内部验证 |
| 二维码与条码     | 当前模块完成；蓝图部分覆盖     | 结构化二维码、线性/零售/矩阵条码，受控外观、校验与 SVG/PNG 导出                 | 假设与内部验证 |
| 图片与设计       | 当前模块完成；蓝图部分覆盖     | 栅格图片、颜色与可访问性，以及严格净化先行的 SVG 查看、格式化与本地转换         | 假设与内部验证 |
| PDF、文档与文件  | 当前阶段覆盖完成；蓝图部分覆盖 | 本地 PDF 页面/隐私处理、文件检查与 ZIP/TAR/Gzip 归档工作流                      | 假设与内部验证 |
| AI 开发辅助      | 当前模块完成；蓝图部分覆盖     | 三模型目录、Token/上下文、Diff、变量模板、严格定义及版本化成本估算              | 假设与内部验证 |

当前注册 128 个本地工具，全部已有生产冷启动离线证据。多制式本地条码模块已完成工具交付和治理；文件与二进制批处理扩展已从图片模块进入 Hash/HMAC、SRI 与 File Type Inspector，并完成首组三工具治理。

### 关键行为与隐私边界

- 目录与兼容注册表统一驱动双语动态路由、分类导航、搜索、Metadata、相关工具、敏感级别和工作区端口，所有既有导入路径保持可用。
- 转换逻辑与 React 分离；大输入和密码学任务通过可取消、带超时的本地 Worker 执行。
- 交互式本地工具的输入默认不上传；登录不会读取或上传其输入、输出、文件、密钥、剪贴板、草稿、预设或历史。当前服务端路径包括用户主动提交的反馈，以及配置后可用的账号、会话、Stripe 托管账单、短期权益、仅接受工作流密文/无密文墓碑的条件同步接口和调用者主动提交 JSON 的 Automation API；仍无分析或广告。
- 兼容文件结果只通过当前应用内存传递；待接收交接 10 分钟失效，文件字节、文件名和 MIME 不写入草稿、预设、历史或 Web Storage。
- 已保存工作流只在独立 IndexedDB 保存名称、工具 slug、步骤 UUID 和端口连接；不读取或保存输入、结果、文件、密钥、草稿、预设或历史，导入制品也不包含内部 UUID 和时间戳。
- Pro 首个切片已实现主动开启的已保存工作流配置 E2EE 同步：不可导出 AES-GCM 密钥保存在独立 IndexedDB，首次启用要求完整重输一次性恢复码，新设备先解密校验制品，增量协调支持离线重试、只读退出窗口和显式三选一冲突处理。恢复码、明文和工具内容不进入网络或同步状态。功能开关与销售仍关闭，也没有真实云端密文。
- Pro 第二个切片已实现受控 JSON Automation API：国际区符合写权益的账号最多创建 10 个 90 天 Key，浏览器生成完整 Key 并只在页面内存显示一次；服务端只保存区域 HMAC 和安全前缀。当前/上一个区域密钥支持零停机验证，旧 Key 成功调用后在事务内升级到当前 HMAC，24 小时幂等重试跨轮换保持有效。`POST /api/v1/tools/json-formatter` 支持五类确定性操作，输入 64 KiB、输出 256 KiB；JSON 明文只在新加坡区域服务器内存处理，输入/输出不写数据库、日志、历史或同步，持久层仅保存幂等指纹和用量时间戳。账号锁保证多 Key 不能绕过总额度。开关默认关闭，中国大陆区等待独立支付权益和数据面。
- Team 第一个切片已实现区域访问治理：Owner/Admin/Member/Viewer、七天一次性邀请、25 成员/25 待邀请额度、90 天元数据权限事件、角色和退出边界。邀请令牌只在浏览器页面内存显示一次，服务端只保存区域 HMAC；当前/上一个密钥允许旧邀请在七天有效期和 24 小时幂等窗口内继续验证。不共享工具输入、输出、文件、工作流、草稿、预设、历史或 API Key。受邀 Free 账号可加入，空间能力跟随所有者 Team 权益。开关默认关闭且仅允许国际区配置，中国大陆区必须使用独立身份、支付、数据库和密钥平面。
- 最近验证保护的账号生命周期 V1 已实现：同步密钥重置原子删除云端密文/墓碑、递增服务端密钥纪元并撤销全部会话；账号删除在单个数据库事务内立即撤销会话、级联删除在线身份/权益/密文、Automation Key 与用量指纹，并创建区域耐久清理作业。作业先向同区域独立账本幂等投递不含邮箱、原始账号 ID、支付 ID、密文或 Automation JSON 的 HMAC 匿名标记，再清理支付客户资料；失败持续指数退避并报告超过 24 小时的积压。作业完成前原始账号 UUID 和支付客户 ID 仅暂存在同区域受限队列表，当前设备本地工作流始终保留。
- 国际区已完成账号/会话与 Stripe 账单权益 V1：客户端只接收内部 UUID、认证方式、短期权益和白名单托管跳转，不含邮箱、令牌、IP、Customer/Subscription/Event ID。真实服务仍未连接，销售开关默认关闭；中国大陆区保持后续独立数据平面且不能启用 Stripe 运行时。
- 每一区域可使用独立、支持当前/上一个凭据轮换的 Bearer 密钥调用内部部署预检；报告只返回固定能力状态和稳定问题码，检查严格配置及迁移 001–007，不读取业务行或输出环境值。当前中国大陆区误配国际反馈、身份、支付或仅国际区能力会失败关闭；预检不替代供应商、备份、代理、并发和合规演练。
- 双语 Pro 方案页现在集中解释 Free/Pro/Team 边界、USD 5 月付/48 年付、14 天无卡试用、同步/API 额度、降级出口和区域数据流；128 个本地工具、文件批处理、本地历史/预设与已保存工作流明确保持免费。页面根据构建时严格配置显示国际区可订阅、方案预览或大陆暂不可用，Team 明确未售且不共享内容；侧栏和账号页形成先理解价值、再登录/结账的路径，页面已加入 PWA 离线包。
- 加密工作流同步与 Automation API 两个真实权益点现提供克制的双语“了解 Pro”入口：Free 状态同时确认每设备 50 条本地工作流和本地 JSON Formatter 仍完整免费；未登录同步状态保留登录与方案两个选择；已有 Pro/Team 但因账单、区域或服务状态不可用时不再错误提示升级。普通本地工具没有新增弹窗、插屏或付费 CTA。
- 反馈服务通过稳定适配器接口隔离验证、匿名限流与投递。国际区适配器使用 Turnstile、Upstash 和 Resend：正文与获授权的可选邮箱经 Resend 投递，Turnstile 处理验证信息，Upstash 仅保存 HMAC 匿名限流计数且不启用 analytics。配置、API、帮助页和部署预检共同绑定 `global`；中国大陆区即使误配国际变量也保持不可用、不会发出供应商请求或跨区转发，并显示区域化说明。
- 执行历史和草稿默认关闭；`personal` 数据需要额外确认，`secret` 数据只在当前会话内存保留。
- 私钥、HMAC Key、OTP 密钥、密钥文件和未声明文件端口的原始字节不得进入草稿、预设、历史、日志或工具传递；显式文件端口仍只使用当前应用内存。
- Hash/HMAC 批量模式支持 2–100 个任意文件，单项 50 MiB、总输入 100 MiB、并发 2；清单可由用户主动复制或下载，应用历史只保存文件数、总字节数和成功/失败/取消汇总，不保存文件名、摘要、Key 或文件内容。相同大小与摘要只称为候选重复文件，不等同逐字节证明。
- SRI 批量模式仅在生成模式开放，支持 2–100 个任意文件、单项 50 MiB、总输入 100 MiB、并发 2；同一规范化 SHA-256/384/512 集合应用于整批，逐项 metadata 和清单只在用户主动下载/复制时带出。Verify 仍只接受单项输入，避免把一条 metadata 错用于整批；历史不保存文件名、metadata 或文件内容。
- File Type Inspector 批量模式支持 2–100 个任意文件、单项和总输入均为 100 MiB、并发 2；Worker 对每项仍只读取最多 64 KiB 文件头。逐项报告和确定性清单汇总六类声明一致性，只在用户主动复制或下载时带出文件名；批次、报告和文件内容不写入草稿、预设、历史或 Web Storage。
- AES 密钥、AAD、IV、原始字段和文件内容不持久化；工作区只传递明文或规范 JSON 包。
- 数字签名与 JWS 的密码学有效性始终与证书信任、载荷可信度和业务授权分开表述。
- X.509 和 CSR 能力只做本地结构及签名检查，不评价系统信任、完整证书链、主机名或吊销。
- PWA 新版本等待用户确认，不自动刷新并丢失未持久化输入；大 Worker 和模型优先按需缓存。
- 双语工具路由在线保持 SSR；未预热工具断网时由对应语言的[离线工具壳](pwa-offline-architecture.md)恢复。

### 平台能力

| 模块                      | 实现         | 验证         | 发布 | 产品   | 主要缺口                                            |
| ------------------------- | ------------ | ------------ | ---- | ------ | --------------------------------------------------- |
| 通用工具体验              | 部分实现     | 工程基线通过 | 候选 | 未验证 | 原生主文本历史迁移、更多批处理工具                  |
| 本地工作区与连续工作流    | 部分实现     | 工程基线通过 | 候选 | 未验证 | 图形编排、跨刷新恢复、同步与自动化                  |
| PWA 与隐私边界            | 当前范围完整 | 工程基线通过 | 候选 | 未验证 | 发布前人工隐私复核                                  |
| 账户、会员、团队与云同步  | Team 治理 V1 | 定向基线通过 | 候选 | 未验证 | 真实服务、区域作业调度/恢复演练、Passkey 与内容共享 |
| API、监控、通知与运营后台 | JSON API V1  | 定向基线通过 | 候选 | 未验证 | 真实数据面、轮换演练、定时/Webhook、监控与后台      |

首页已提供任务引导与默认折叠的完整目录，侧边栏使用单分类展开；用户还可主动粘贴最大 64 KiB 文本，在本地识别 JSON、JWT、数据库连接串、URL、SVG/XML、PEM、dotenv、cURL、CSV/TSV、IP/CIDR 与 YAML 等 15 类内容，并按敏感性和兼容端口推荐已注册工具。识别入口不读取剪贴板、不联网、不写草稿、历史或 Web Storage；在线时只向声明主文本输入的工具执行当前文档内存交接，离线文档导航会明确降级为只打开缓存工具，不虚假承诺携带内容。工作区同时支持草稿、安全预设、可搜索的内存文本传递，以及图片、PDF、归档和通用文件检查的单文件结果交接。Archive Creator 可接收 25 MiB 任意单文件并输出最大 100 MiB 的 ZIP/TAR/Gzip；Inspector 与 Extractor 接收最大 100 MiB 归档，Extractor 输出最大 50 MiB 固定名二进制；File Type、Text Encoding 与 Hex Viewer 以 `*/*`/100 MiB 输入接收结果，但仍只读取受控切片。目标列表会按 MIME 和当前结果实际大小排除无法接收的工具。文件待接收交接只留在当前应用内存并于 10 分钟失效，目标已有文件时必须确认覆盖；离线工具壳会在同一文档内切换工具以保留交接。

共享 CodeMirror 现提供可发现、带禁用状态的会话级撤销/重做控件。当前工具级基线为 24 个静态可编辑实例、1 个条件实例和 10 个显式只读实例；除共享文本与 Text Diff 外，Text Escape、Text Generator、URL Encoder 与 Punycode Converter 的主输入也已迁入。严格文件逐字段覆盖、导入后持久化暂停、Text Generator Worker、URL 查询派生历史边界、Punycode 本地零保留语义和工作区协议保持不变；这些工具的只读输出仍用原控件且不显示历史操作。治理契约锁定四工具均为 `local`、`normal` 和服务端零保留，Lorem 参数模式不渲染编辑器，URL Query 的 Key/Value 短字段不接入主输入撤销栈。下一批锁定 Commit Message Body、Conventional Commit Message、cURL Source，以及 Git Command 的 Commit Message/Pathspecs 五个长文本字段；其他短字段继续排除。按钮与原生快捷键共用 CodeMirror 页面会话状态，刷新后清空且不写草稿、执行历史、Web Storage、IndexedDB、同步或网络。完整字段和排除矩阵见 [CodeMirror 会话编辑历史治理矩阵](code-editor-history-governance.md)。

严格文本导入现已覆盖三十一个编辑器。JSON、YAML、XML、TOML、INI 与 Properties 支持单文件拖放/选择；Code Formatter、Markdown Workbench、Text Diff、Merge Conflict Resolver、Text Case Converter、Line Processor、Text Statistics、Regex Tester、Text Escape、Text Generator、URL Encoder、JOSE Inspector、Punycode Converter、AES-GCM Envelope、Secret Scanner、Personal Data Scanner、Text Redactor、Database Connection Inspector、Env Inspector、Dockerfile Analyzer、Docker Compose Analyzer、Kubernetes Manifest Analyzer、SVG Sanitizer & Viewer、SVG Formatter & Minifier 与 SVG Converter 支持把单文件选择到明确字段；Markdown/HTML 和 Diff 左右输入分别确认目标，不会改动同工具其他字段。共享读取器与 React 导入控制器要求扩展名或精确文件名以及浏览器声明的 MIME 符合字段策略，空 MIME 仅在名称策略匹配时接受，并以 fatal UTF-8 解码及拒绝 NUL 二进制迹象。前十九个入口为 5 MiB；AES-GCM JSON 包约 66.75 MiB；三个敏感扫描/脱敏入口为 1 MiB；数据库连接串与四个 DevOps 配置入口为 512 KiB；三个 SVG 入口为 2 MiB。无扩展名 `Dockerfile` 只按精确名称接受。非空字段必须确认覆盖，错误在对应输入侧显示。未编辑的导入值暂停自动草稿捕获，相关复制、下载、执行或转换也不写历史；URL Encoder 由导入来源解析且尚未编辑的查询参数延续同一边界。三个敏感扫描/脱敏入口与三个 `secret` SVG 工具始终排除草稿、预设、历史和工作区；数据库与 DevOps 检查器只在主动编辑后恢复脱敏历史。SVG 仍先经 allowlist 净化再显示、格式化或发送到受控 Worker，原文、文件名和待确认正文不持久化。待确认正文只在当前页面内存，不写 Web Storage、IndexedDB、同步或网络；六个结构化格式化器也不保留文件名。Base Encoder、Mail Encoding 与 Binary Serialization 的 `File.text()` 仅用于用户明确选择文本模式后的二进制/文本双路径，继续保留原始字节语义。完整字段、扩展名/精确文件名、MIME、上限和持久化矩阵见[严格文本文件导入治理矩阵](strict-text-file-import-governance.md)。

版本 1 多文件任务底座现已提供纯内存队列、稳定条目身份、1–4 并发、单项与汇总进度、取消、部分失败和 Blob 结果释放；共享图片批次硬上限为 100 项、单项 25 MiB、100 MiB 总输入/留存输出和并发 2。Image Compressor、Image Resizer、Image Format Converter 与 Image Crop & Rotate 已完成模块治理，共用归档验证/命名/ZIP 核心及队列工作台。Hash/HMAC、SRI Generate 与 File Type Inspector 已成为前三个非图片采用者：公共工作台统一文件选择、结果释放、进度、状态行、取消和清单操作，核心契约统一 2–100 项、100 MiB 总输入、并发 2、终态汇总和换行 JSON 制品；各工具继续保留不同的单项上限、读取方式、算法、历史摘要、schema 与固定文件名。独立的本地工作流 V1 允许保存 2–8 个兼容主文本端口形成的线性工具顺序，每设备最多 50 个、单记录/导入制品最多 16 KiB，支持双语创建、编辑、复制、删除、启动及严格 JSON 导入/导出；IndexedDB 不可用时只降级到当前会话。启动后，当前文档内存保存运行步骤，工具头部显示进度、下一步和显式发送动作；目标输入仍沿用 10 分钟载荷与覆盖确认，最后一步需手动完成。一次性 URL fragment 只用于断网文档导航且进入工具后立即移除，刷新不会恢复运行。工作流不保存内容或自动执行；符合权益且用户主动启用时，客户端只上传加密后的工作流配置和无密文墓碑，并在离线后重试或出现并发修改时暂停等待明确选择。图形编排、其余多数非图片工具批处理和云端执行仍未实现。

Pro 价值路径选择已保存工作流配置的端到端加密同步作为首个纵向切片。版本 1 wire contract 只接受 UUID 元数据、AES-256-GCM 密文或无密文墓碑，浏览器端随机 256 位密钥通过一次性恢复码交给用户；AAD 绑定资源、所有者、设备和版本元数据，错误密钥或任何篡改均失败关闭。服务端使用 30 天墓碑、强 ETag、幂等条件写、签名增量游标、短期权益和 50 条/24 KiB/2 MiB/120 次滚动小时额度；客户端在独立 IndexedDB 保存不可导出密钥和精确密文待办，校验恢复码后增量拉取，只读权益不推送，并将双端编辑/删除冲突交给用户选择本地、远端或副本。真实服务仍未连接。完整决策见[ADR-0001](adr/2026-08-02-pro-value-contract.md)。

第二个 Pro 切片把服务端数据分类限制为调用者主动提交的 JSON：区域 API Key HMAC、当前/上一个密钥的零停机轮换、幂等、账号级事务限流、五类 JSON 转换和账户页一次性 Key 体验已完成。与 E2EE 同步不同，JSON 明文进入区域服务器内存，因此生产启用前仍必须完成代理/CDN/APM 零正文审计、真实 PostgreSQL 并发压力测试和区域轮换演练；本地 JSON Formatter 不受权益影响。完整契约见 [JSON Automation API V1](automation-api.md)。

Team 权限治理 V1 在不引入内容共享的前提下完成区域空间、成员角色、一次性邀请、权限事件、账户生命周期级联和双密钥邀请验证。所有写入都要求同站精确 JSON；配额与权限变更以团队行锁串行，安全退出不因权益结束而阻断。生产启用前仍需真实 PostgreSQL 并发/死锁压力、区域轮换演练、备份删除恢复演练与 Team 商业方案审批。完整契约见 [Team spaces access governance V1](team-spaces.md)。

国际区供应商和商业边界已确认：Better Auth 在同源 Next.js 服务中管理 `HttpOnly` 会话，以 Supabase Pro 新加坡区 PostgreSQL 保存身份、账单投影、密文和 Automation HMAC/用量时间戳，Resend 发送登录邮件，Stripe 成为订阅事实来源；反馈的 Turnstile/Upstash/Resend 组合已隔离为国际区适配器。中国大陆区在主体、许可和国内供应商就绪后使用完全独立的数据与供应商平面，当前帮助页和 API 明确失败关闭且不跨区转发。账号/会话、账单权益、E2EE 同步、JSON Automation API、生命周期、双密钥 HMAC 轮换、区域删除作业和脱敏部署预检均已实现但保持配置关闭。真实数据库、邮件、OAuth、Stripe sandbox、外部账本和调度器尚未连接；备份恢复重放、自动化代理日志审计、区域轮换演练、Passkey 与大陆供应商仍未上线。

### 发布证据

- 发布与证据的唯一入口是[发布与证据索引](release-index.md)；候选门槛、外部证据、试用和区域证据只在各自所有者文档维护。
- 发布状态仍为候选：本地候选报告可生成；GitHub Actions 已启用，`main` 已配置严格必需检查 `quality`、`image (global)`、`image (cn)`、PR-only（0 必需审批）、`enforce_admins=true` 和禁止强推/删除，且 `CI`、`Regional container` 与 `Full browser and PWA` 三条基线工作流已在 `074bb6d` 上真实成功。仓库规则要求 `main` 仅通过 PR 合并。真实双区域、`full-browser` 连续三次成功、人工无障碍/隐私和 5–8 名目标开发者试用未完成，自动化最多输出 `eligible-for-final-manual-go-no-go`。这些事项当前不排期，也不作为活跃任务跟踪。

## 工程质量基线

### 分层门槛

验证阶梯、PR CI 和发布矩阵由 [AGENTS.md](../AGENTS.md) 与 `.opencode/skills/` 维护，本文不复制命令。当前固定门槛：覆盖率 statements 70%、branches 60%、functions 66%、lines 71%，只允许提高；PWA 预算以 `config/pwa-budget.json` 为准（target 128 条/14 MiB，warning 132 条/15 MiB，hard 140 条/16 MiB），警戒状态进入模块治理；本地 Vitest 最多 4 worker，Playwright 最多 2 worker。

### 最新证据

- 2026-12-17 框架重构 WP-11 i18n 所有权集中（Web API 四工具文案分段）：新增 `src/lib/i18n/tool-copy/{http-header-analyzer,cache-control-analyzer,cors-analyzer,url-inspector}.ts`，以 `LocalizedCopy` 与 `localizedCopy` 导出各工具 `*CopyBundle`、`*CopyFor(locale)` 及 `*ErrorCopyFor(locale)`；UI 文案、占位符与错误提示逐字来自原组件内联 `copyFor` 与中文本地化错误分支，HTTP Header 的 `tooLarge` 以 `{maximumKiB}` 模板保存、URL Inspector 的 `tooLarge` 以 `{maximumBytes}` 模板保存并由 `formatLocalizedCopy` 结合原上限格式化；HTTP Header、Cache-Control 与 CORS 的错误英文值补齐为双语完备且无中文，英文运行时仍直返原始错误消息。四个组件删除本地 `copyFor` 并改从集中 getter 取值：HTTP Header 保留英文直返与中文错误码/消息分支顺序，Cache-Control/CORS 运行期中文错误改读错误 getter 且恢复路径保留原始错误消息，URL Inspector 保留错误前缀标点并格式化模板。`bilingual-consistency.test.ts` 新增四个 bundle 的叶键对齐/非空/en 无中文检查，旧内联双语与中文 UI AST 扫描继续保留。验证 `pnpm i18n:check`、四组受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与四项定向 Chromium E2E 通过（PWA 状态只读 `.next/pwa-budget-report.json`），临时 AST 对比确认全部 UI、模板与中文本地化错误文案和迁移前逐字一致。本次仅迁移 Web API 四工具文案，其余工具、共享 helper 与页面内联 copy 及旧扫描留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-11 i18n 所有权集中（数据工具四工具文案分段）：新增 `src/lib/i18n/tool-copy/{code-formatter,data-to-sql,sql-ddl-generator,delimited-data}.ts`，以 `LocalizedCopy` 与 `localizedCopy` 导出各工具 `*CopyBundle` 与对应 getter；UI、格式/模式/方言/类型标签、高级表格工作台标签与错误文案逐字来自原组件内联对象，`rowsPerStatement`/`columnLimit` 以 `{maximum}` 模板保存并由 `formatLocalizedCopy` 格式化，SQL DDL 保留原未使用的 `genericError` 文案键。`code-formatter.tsx` 删除本地 `zh` 条件并改从 `codeFormatterCopyFor` 取值（中文 `NO_SAFE_REDUCTION` 警告分支读 `noSafeReduction`）；`data-to-sql.tsx` 与 `sql-ddl-generator.tsx` 删除本地 `copyFor`/`localizedError` 字面量，英文仍直返 `error.message`，中文路径/错误码分支保持顺序；`advanced-table-workbench.tsx` 删除 `labels` 映射改读 `advancedTableWorkbenchCopyFor`，`delimited-data-tool.tsx` 完整表格工作台按钮改读 `delimitedDataCopyFor` 且保留 `DelimitedDataDictionary` prop。`bilingual-consistency.test.ts` 新增四个 bundle 的叶键对齐/非空/en 无中文检查，旧内联双语与中文 UI AST 扫描继续保留。验证 `pnpm i18n:check`、四组受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与六项定向 Chromium E2E 通过（PWA 状态只读 `.next/pwa-budget-report.json`），临时 AST 对比确认全部 UI、标签、模板与中文本地化错误文案和迁移前逐字一致。本次仅迁移数据工具四工具及共享高级表格工作台文案，其余工具与页面内联 copy 及旧扫描留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-11 i18n 所有权集中（文本与代码五文件文案分段）：新增 `src/lib/i18n/tool-copy/{text-case-converter,line-processor,regex-tester,text-statistics,text-tool-shared}.ts`，以 `LocalizedCopy` 与 `localizedCopy` 导出各工具 `*CopyBundle` 与 `*CopyFor(locale)`/标签 getter，UI、模式、操作、模板、统计标签与共享公共标签/错误文案逐字来自原组件内联对象；阅读时间以 `{seconds} 秒`/`{seconds} sec` 模板保存并在调用边界用 `formatLocalizedCopy` 格式化。`text-case-converter.tsx`、`line-processor.tsx`、`regex-tester.tsx` 与 `text-statistics.tsx` 删除本地标签/文案对象及内联 `locale === "zh"` UI 条件，改从集中 getter 取值；`text-tool-shared.tsx` 删除内联 `commonLabels` 与错误提示字面量，`localizedError` 保持原错误码/消息匹配规则并改读共享 bundle，DOM、交互与记录详情不变。`bilingual-consistency.test.ts` 新增五个 bundle 的叶键对齐/非空/en 无中文检查，旧内联双语与中文 UI AST 扫描继续保留。验证 `pnpm i18n:check`、受影响组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与四工具定向 Chromium E2E 通过（PWA 状态只读 `.next/pwa-budget-report.json`），临时 AST 对比确认文案与迁移前逐字一致。本次仅迁移文本与代码五文件文案，其余工具与页面内联 copy 及旧扫描留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-11 i18n 所有权集中（网络与安全五工具文案分段）：新增 `src/lib/i18n/tool-copy/{secret-scanner,personal-data-scanner,text-redactor,ip-address-inspector,cidr-matcher}.ts`，以 `LocalizedCopy` 与 `localizedCopy` 导出各工具 `*CopyBundle`、`*CopyFor(locale)` 及标签/分类/关系 getter，UI 文案与映射逐字来自原组件内联对象，动态提示以占位模板保存。`secret-scanner.tsx`、`personal-data-scanner.tsx`、`text-redactor.tsx`、`ip-address-inspector.tsx` 与 `cidr-matcher.tsx` 删除本地 `copyFor`、`labels`、`categoryCopy` 及关系标签映射，改从集中 getter 取值，`showing`/`tooLarge`/`malformedLine` 通过 `formatLocalizedCopy` 结合现有上限常量格式化；共享 `sensitive-data-scanner.tsx` 的 `labels` prop 改为当前 locale 的映射，DOM、交互、脱敏与行为不变。`bilingual-consistency.test.ts` 新增五个 bundle 的叶键对齐/非空/en 无中文检查，旧内联双语与中文 UI AST 扫描继续保留。验证 `pnpm i18n:check`、五工具组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与五工具定向 Chromium E2E 通过（PWA 状态只读 `.next/pwa-budget-report.json`），临时 AST 对比确认文案与迁移前逐字一致。本次仅迁移网络与安全五工具文案，其余工具与页面内联 copy 及旧扫描留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-11 i18n 所有权集中（DevOps 配置卫生工具文案分段）：新增 `src/lib/i18n/tool-copy/{env-inspector,dockerfile-analyzer,docker-compose-analyzer,kubernetes-manifest-analyzer}.ts`，以 `LocalizedCopy` 与 `localizedCopy` 导出各工具 `*CopyBundle`、`*CopyFor(locale)` 与 `*DiagnosticCopyFor(locale)`，UI 与诊断文案逐字来自原组件内联 `copyFor`/`diagnosticCopy`。`env-inspector.tsx`、`dockerfile-analyzer.tsx`、`docker-compose-analyzer.tsx` 与 `kubernetes-manifest-analyzer.tsx` 删除本地文案对象并改从集中 getter 取值，诊断查找改用本地化后的 `diagnosticCopy[item.code]`，DOM、脱敏与行为不变。`bilingual-consistency.test.ts` 将 `src/lib/i18n/tool-copy/` 纳入集中文案所有权并排除旧扫描，新增四个 bundle 的叶键对齐/非空/en 无中文检查；旧内联双语与中文 UI AST 扫描继续保留。验证 `pnpm i18n:check`、四工具组件测试、`pnpm verify:quick`（lint、format、architecture、unit/component、docs）、`pnpm build` 与四工具定向 Chromium E2E 通过（PWA 状态只读 `.next/pwa-budget-report.json`），临时 AST 对比确认文案与迁移前逐字一致。本次仅迁移 DevOps 四工具文案，其余工具与页面内联 copy 及旧扫描留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-11 i18n 所有权集中（框架分段）：`src/lib/i18n/dictionaries.ts` 改为组合门面，字典迁至 `dictionaries/` 的 core、pwa、tools、workspace、workflows 子模块并保留既有顶层形状、类型重导出与不支持 locale 抛错；新增 `copy.ts` 的 `localizedCopy` 与 `formatLocalizedCopy`。字典新增 `layout.{toolShell,notFound}`、`pwa.{manifest,offlinePage,offlineShell}`、`fileBatchWorkbench`、`workspace`、`history`、`workflows.run` 静态模板及 `historyActionDictionaries`；框架布局、语言切换徽标、404、离线页/离线壳、PWA manifest 元数据、工作区/历史/工作流文案包装与共享非图片批量工作台公共文案改为从字典或共享助手取值，旧字典与文案包装输出经临时快照逐字对比保持一致。`bilingual-consistency.test.ts` 排除字典源并新增子模块与历史动作 bundle 的叶子键对齐/非空/en 无中文检查，旧内联双语与中文 UI AST 扫描继续保留；`dictionaries.test.ts` 增加类型级 key 完备断言、运行时叶键对齐、徽标与历史动作测试，`copy.test.ts`、`config.test.ts`、`language-switch.test.tsx` 补充对应回归。验证 `pnpm i18n:check`、定向单测/组件测试、`pnpm test:unit`、`pnpm test:component`、`pnpm lint`、`pnpm architecture:check`、`pnpm build`、Chromium E2E 全套、`pnpm verify:quick`、`pnpm docs:check` 通过，PWA 状态只读 `.next/pwa-budget-report.json`。本次为分段迁移的框架阶段：工具专属 `copyFor` 与各页面/工具模块剩余内联双语块不在本次范围，留待后续 WP-11 分段；未改文案、语言列表、路由、cookie、元数据/SEO 输出、隐私、离线集合或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-10 File-batch Workbench 统一：L1 新增 `src/lib/tools/file-batch/workbench-state.ts` 无头状态机（选择校验优先级不变）与测试、`artifact-contract.ts` 统一 `manifest` / `raster-image-archive` 产物契约与测试，`non-image-contract.ts` 增加 manifest 适配器；图片编号命名、归档输出收集与栅格归档适配器迁至 `src/lib/tools/image-transformation/batch-artifact.ts` 并保留逻辑与格式。L3 新增 `src/features/tools/file-batch-workbench/use-file-batch-workbench.ts` 共享 hook 与 `slots.tsx` 通用插槽及组件测试；非图片与图片工作台改为薄封装并保留原导出与调用方兼容，Hash/HMAC、SRI、File Type Inspector 改用 manifest 契约适配器。更新注册一致性共享 feature 目录声明。验证定向 L1 单测、受影响与全量组件测试、`pnpm test:unit`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm build`、定向 Chromium 桌面/移动图片与非图片批量 E2E、`pnpm verify:quick`、`pnpm docs:check` 通过（PWA 状态只读 `.next/pwa-budget-report.json`）。未改校验规则、文案、限制、队列语义、产物格式、视觉、DOM 或单工具问题，未新增依赖；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-09 Workspace Provider 拆分与存储统一：`src/components/layout/tool-workspace-provider.tsx` 缩为保留全部既有导出与 `"use client"` 的组合门面，内部拆分到 `src/components/layout/tool-workspace/` 的文案、类型、上下文、交接、按钮、工作流运行条、字段 hooks、工作区弹窗、确认弹窗与 Provider 模块；内联文案逐字迁至 `copy.ts`、`workflowRunCopy` 与 `tool-history-copy.ts`；`workspace-provider.tsx` 及测试重命名为 `workspace-preference-provider.tsx` 及测试并更新全部导入。新增 `src/lib/workspace/indexeddb.ts` 统一打开数据库、请求、事务与会话回退，迁移工作区数据、历史、已保存工作流与同步状态四个存储并保留各自数据库名、版本、对象仓库、索引、记录版本、错误文案、会话回退与中止语义。新增 `src/lib/workspace/cross-tab.ts` 统一 BroadcastChannel、工作区数据 localStorage 双读信号、历史广播与工作区偏好 localStorage 读写/监听，保留原通道名、存储键、消息格式与错误容忍语义；Provider 迁移后行为、DOM 与文案不变。新增 IndexedDB 与跨标签页原语测试，扩展/迁移偏好、历史与工作区 Provider 测试。`pnpm vitest run --project unit src/lib/workspace src/lib/workflow-sync/state-storage.test.ts`、目标组件测试、`pnpm verify:quick`（含 lint、format、architecture、unit/component、docs）、定向 Chromium E2E（连续工作区、交接、保存工作流、草稿与历史持久化）与 `pnpm verify:module` 通过（PWA 条目/字节与预算状态只读 `.next/pwa-budget-report.json`）。未改存储 schema、版本、键、TTL、限制、隐私边界或同步逻辑，未修复潜在跨标签页缺陷，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-17 框架重构 WP-08 PWA 预缓存与预算单一来源：`src/lib/pwa/offline-config.ts` 单源化首页路径、固定预缓存路由、兜底路由与请求匹配；Worker 清单新增关键/按需 URL 派生；新增 `src/lib/pwa/precache-plan.ts` 纯函数从 locale 配置、目录离线能力、关键 Worker、运行时与按需资产派生固定路由、构建 glob/忽略项与兜底路由；Serwist 路由使用计划并在 `manifestTransforms` 中规范化 URL、追加固定路由和写出 `.next/pwa-precache-manifest.json`；`scripts/report-pwa-budget.mjs` 改为校验结构化清单并保留 `.next/pwa-budget-report.json` 输出，删除对 `sw.js.body` 的读取与正则解析；Service Worker 兜底条目按 locale 遍历生成，离线页语言链接由 `getPwaHomeUrl` 与 locale 派生且 DOM/RSC 输出字节保持。`pnpm build` 报告除 `commit` 外与 `main` 逐字段一致（entries/bytes target，数值只读报告），结构化清单 URL 顺序与 `sw.js` 及基线一致；`pnpm verify:delivery`、`pnpm verify:module`、`pnpm test:e2e:pwa`、`pnpm registry:check`、`pnpm docs:check` 通过。未改离线工具集合、预算阈值/基线/警告策略、缓存匹配/过期/更新确认策略、语言列表、工具行为、文案、隐私或部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-06 Worker 执行框架统一：新增 `src/lib/workers/` 协议、执行器、handler 注册助手与冻结清单，按清单登记 Worker 源、URL、超时、标签、PWA 关键/按需与 handler，并派生按需 Worker URL；全部 Worker 入口改为自注册 handler 且仅导入 L0/L1 纯逻辑/协议与运行时，领域负载协议归位 `src/lib/tools/<domain>/worker-protocol.ts`，原 feature 协议与执行器保留兼容重导出；手写 `new Worker(` 模板收拢至 `executeWorkerTask`，保留原有超时、取消、进度、transfer、错误码/文案/路径。`scripts/build-workers.mjs` 改按清单构建，PWA 按需资产由清单派生且 `config.ts` 拆出轻量配置兼容门面以保持 Service Worker 预缓存集合与顺序；一致性测试校验清单与 handler 自注册，删除全部 WP-06 架构例外。`pnpm workers:build`、`pnpm registry:check`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm test:unit`、`pnpm test:component`、`pnpm docs:check`、`pnpm deployment:check`、`pnpm migrations:check`、`pnpm build`、`pnpm verify:module`（含完整生产 PWA 套件）与定向 Chromium E2E 通过，PWA 报告 entries/bytes 保持 target（数值只读 `.next/pwa-budget-report.json`）；未改算法、负载协议、超时值、进度文案、错误码/信息/路径、Worker 名/工种、PWA 缓存策略或预算、工具/隐私/离线集合/部署策略，未新增依赖或修复单工具缺陷；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-05 服务端平台内核：新增 `src/lib/server/` 请求、Origin、响应、会话、限流与 `globalThis` 单例内核及单元测试；6 个业务 `http.ts` 改为薄包装，23 个 `src/app/api/**/route.ts` 委托内核，6 处 `globalThis.itTools*Runtime` 单例统一使用工厂；固定窗口限流归位内核并保留 `security/fixed-window-rate-limit.ts` 兼容重导出，`auth/account-api.ts` 保留 `providerSessionToSnapshot` 重导出；5 份路由契约测试移至 `src/app/api/**/routes.test.ts`，删除 `config/architecture-rules.json` 中对应 5 条 WP-05 `lib-no-ui-entry` 例外，保留其他工作包存量例外。`pnpm test:unit`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm deployment:check`、`pnpm migrations:check`、`pnpm build`、`pnpm verify:delivery` 通过，生产构建 PWA 报告 entries/bytes 保持 target（数值只读 `.next/pwa-budget-report.json`）；未改 Origin 策略、限流参数、会话语义、鉴权边界、状态码、响应体/头、`src/proxy.ts`、端点、隐私策略、离线集合或部署策略，未新增 schema 校验库或运行时依赖，未运行完整 PWA/浏览器套件；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-04 共享内核与跨层去耦：新增最小 L0 `src/lib/shared/`，包含共享结果类型、UUID 严格校验、UTF-8 字节计数、IP/CIDR/掩码/范围纯原语、JSON 解析/排序/修复与五类变换纯原语、只读生成 slug 成员校验及对应单元测试。IP、data-format 与 `pro/contracts.ts` 保留同名导出兼容门面并由工具定义与共享内核统一实现；`security`、`automation-api`、`feedback` 改用共享原语与只读 slug 数据；删除 `config/architecture-rules.json` 中 5 条 WP-04 `server-no-tools-or-ui` 例外，保留其他工作包 44 条例外。`pnpm verify:delivery`（含 lint、format:check、architecture:check、unit/component、docs:check、deployment:check、migrations:check、生产构建与 PWA 报告）、`pnpm test:unit`、`pnpm lint` 通过，生产构建 PWA 报告 entries/bytes 保持 target（数值只读 `.next/pwa-budget-report.json`）；未改 IP/JSON 算法、错误信息、边界、工具行为、文案、隐私策略、离线集合或部署策略，未引入校验库，未运行完整 PWA/浏览器套件；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-03 Registry 拆分为 Catalog 与派生索引：`src/lib/tools/catalog/` 承载定义助手、工作区端口助手、13 分类数据与目录级不变式测试，`toolRegistry` 保持原有全局顺序；`src/lib/tools/registry.ts` 缩为兼容门面并保留全部既有导出；`getToolPrivacyCopy` 迁至 `privacy-copy.ts`，用显式隐私变体替代 slug 特判且输出逐字一致；图标名、启动分组、推荐映射与 PWA 离线工具集合分别归位为由目录或能力派生；新增只读 `src/lib/shared/generated/tool-slugs.json` 并由 `catalog.test.ts` 校验。`registry.test.ts` 逐工具断言按分类拆分并接入 `registry:check`，`docs:check` 改读 slug 清单计数。`pnpm registry:check`、`pnpm test:unit`、`pnpm i18n:check`、`pnpm lint`、`pnpm format:check`、`pnpm architecture:check`、`pnpm docs:check`、`pnpm verify:quick`、`pnpm build` 均通过；PWA 报告保持 target（数值只读 `.next/pwa-budget-report.json`）。未改工具名称、描述、关键词、SEO、相关工具、端口、能力、隐私文案、离线集合或部署策略，未运行完整 PWA/浏览器套件；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-12 配置单一来源与 deployment 脚本分层：运行时契约从 `config/deployment-regions.json` 派生区域和功能开关，并导出供应商与受保护密钥分组；`auth/config.ts` 与 `deployment-readiness/config.ts` 改为引用契约，删除重复区域与供应商数组。新增 `scripts/check-deployment-config.mjs` 并接入 `deployment:check`，校验规范源、`.env.example`、`deploy/*.runtime.example`、readiness 开关引用及 CI/full-browser/区域工作流环境键、构建参数与区域矩阵一致；证据模块与测试迁至 `scripts/deployment/`，`src/lib/deployment/` 只保留运行时契约；`Dockerfile` 构建校验读取配置并复制区域配置到 runner，断言同步更新。`pnpm deployment:check`、`pnpm migrations:check`、`pnpm verify:delivery`、`pnpm lint`、`pnpm format:check`、`pnpm docs:check` 与相关单元测试通过；PWA 报告保持 target（数值只读 `.next/pwa-budget-report.json`）。未改工具行为、部署策略、密钥、证据规则、CI 环境值、隐私或 PWA 缓存，未运行完整 PWA/浏览器套件；发布与产品状态不提升。
- 2026-12-16 框架重构 WP-07 工具组合统一：新增共享 `ToolHost` 固定 `ToolWorkspaceProvider`、`ToolHistoryProvider` 与 `ToolShell` 的组合顺序，在线工具页与离线工具壳共同调用；离线加载态、pathname 解析与字典获取留在离线壳，`key={tool.slug}` 的切换重置语义保留。新增工具组合顺序与 SSR 回归测试；`pnpm test:component`、`pnpm registry:check`、`pnpm build`、`pnpm verify:delivery` 通过（PWA 报告保持 target，数值只读 `.next/pwa-budget-report.json`）；未改 Provider 内部状态、路由、离线缓存、文案、隐私或部署策略，未运行完整 PWA/浏览器套件。发布与产品状态不提升。
- 更早证据已归档到[开发历史归档](development-history.md#进度文档快照迁移2026-12-16)。
- 当前 PWA 条目、字节、安装时间和预算状态只读 `.next/pwa-budget-report.json`；工具数量和分类只读 `src/lib/tools/catalog/`（兼容入口 `src/lib/tools/registry.ts`）；预算阈值只读 `config/pwa-budget.json`。本页不手抄这些变化值。

## 活跃风险

| 风险                          | 当前状态                                                                                                                                                                                                                                                                                                                                                            | 控制与下一步                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 本地测试资源竞争              | 已按 Node/jsdom 分层并限制并发                                                                                                                                                                                                                                                                                                                                      | 日常定向验证；完整矩阵交给 CI 与发布节点                    |
| 依赖与容器供应链漂移          | 三条基线已在 `074bb6d` 通过，区域镜像 Trivy 无阻断项                                                                                                                                                                                                                                                                                                                | 定期重跑 Regional container 与发布前扫描                    |
| Tokenizer 体积与准确性边界    | 2 条/约 3.25 MiB；本地仅计纯文本                                                                                                                                                                                                                                                                                                                                    | 已锁 Worker/上限；治理复核预算与排除项                      |
| 自动可访问性验收不足          | 自动冒烟已覆盖关键界面，人工清单待跑                                                                                                                                                                                                                                                                                                                                | 完成 Chromium 键盘和 Safari + VoiceOver 验证                |
| PWA 预缓存膨胀                | 当前状态只读 `.next/pwa-budget-report.json`                                                                                                                                                                                                                                                                                                                         | 后续重型平台先锁定体积预算                                  |
| Automation API 明文与生产演练 | 双密钥轮换已实现；代理与真实数据面尚未审计                                                                                                                                                                                                                                                                                                                          | 启用前完成零正文日志、并发压力和区域轮换演练                |
| Team 并发、邀请演练与商业边界 | 双密钥轮换已实现；未接真实数据库或可销售权益                                                                                                                                                                                                                                                                                                                        | 启用前完成锁压力、区域轮换、删除恢复和定价审批              |
| 区域删除账本与恢复未演练      | 代码契约完成，真实账本/备份尚未连接                                                                                                                                                                                                                                                                                                                                 | 保持开关关闭；逐区完成归档与恢复重放审计                    |
| 注册表和大型工作台过大        | 持续存在；WP-01 边界、WP-02 验证单源、WP-03 目录拆分、WP-04 共享内核、WP-05 服务端平台内核、WP-06 Worker 执行框架、WP-07 工具组合、WP-08 PWA 预缓存/预算单源、WP-09 工作区 Provider/存储统一、WP-10 批量工作台统一、WP-11 i18n 框架、DevOps 工具文案、网络与安全五工具文案、文本与代码五文件文案、数据工具四工具文案及 Web API 四工具文案分段、WP-12 配置单源已落地 | 按框架重构计划独立交付各工作包，不与新功能混做              |
| 内联双语文案所有权分散        | WP-11 框架分段已拆分子模块并集中框架、PWA、Provider 与共享工作台文案；DevOps 配置卫生四工具、网络与安全五工具、文本与代码五文件、数据工具四工具及 Web API 四工具文案已迁入 L2 bundle；其余工具与页面内联 copy 及旧扫描仍保留                                                                                                                                        | 后续 WP-11 分段按模块迁入各自 bundle，旧 AST 扫描保留至清零 |
| 区域/开关/供应商配置漂移      | WP-12 已建立规范源与一致性检查器                                                                                                                                                                                                                                                                                                                                    | 新增区域、供应商、开关或工作流环境键时同步更新校验器与测试  |
| 跨浏览器仅覆盖关键流程        | 持续存在                                                                                                                                                                                                                                                                                                                                                            | 每日运行 Firefox/WebKit，按缺陷和用户证据扩展               |
| 产品价值缺少真实用户证据      | 协议已建立，招募和场次未开始                                                                                                                                                                                                                                                                                                                                        | 完成 5–8 名目标开发者试用                                   |
| 本地数据模型缺少长期升级样本  | 可控                                                                                                                                                                                                                                                                                                                                                                | 保持版本化、严格校验，并为升级补兼容测试                    |

## 当前路线

### 当前焦点

- 框架层重构已启动：WP-01 架构基线与边界守卫、WP-02 验证与 CI 单源对齐、WP-03 Registry 拆分为 Catalog 与派生索引、WP-04 共享内核与跨层去耦、WP-05 服务端平台内核、WP-06 Worker 执行框架统一、WP-07 工具组合统一、WP-08 PWA 预缓存与预算单一来源、WP-09 Workspace Provider 拆分与存储统一、WP-10 File-batch Workbench 统一、WP-11 i18n 所有权集中（框架分段、DevOps 配置卫生工具文案分段、网络与安全五工具文案分段、文本与代码五文件文案分段、数据工具四工具文案分段、Web API 四工具文案分段）、WP-12 配置单一来源完成，下一交付 WP-11 后续分段（其余工具与页面内联双语文案），随后按 M0–M4 顺序推进 WP-13、WP-14 等其余工作包；每个工作包独立短期分支与 PR，行为保持并保留全部质量、隐私、离线与部署门槛。
- 发布状态仍为候选：GitHub Actions 已启用、`main` 分支保护已配置三项必需检查 `quality`、`image (global)`、`image (cn)`、PR-only、`enforce_admins=true` 与禁止强推/删除，`CI`、`Regional container` 与 `Full browser and PWA` 基线已在 `074bb6d` 真实通过；真实双区域、人工无障碍/隐私和 5–8 名目标开发者试用未完成；自动化最多输出 `eligible-for-final-manual-go-no-go`。这些事项当前不排期，也不作为活跃任务跟踪。

### 近期方向

- 框架重构期间不混入单工具 P2 修复；按已批准方案 M0–M4 依次交付工作包并逐步清空架构白名单，完成后按[剩余 P2 清单产品价值评估](p2-backlog-evaluation.md)优先修复 CSV/TSV 负数值导出。
- 工具模块仍按 3–5 个相关工具一个模块交付，模块治理单独收口，详细完成证据写入历史归档；维护巡检节奏见 `.opencode/skills/it-tools-maintenance/SKILL.md`，PWA 指标只读构建报告。

### 明确后置

General 多签名生成、远程 JWKS、JWE 解密、证书链、系统信任、根/中间 CA、CSR 签发、Ed25519、加密私钥、RSA/ECC 加解密和泄露查询继续按各自安全边界后置。数据库 JDBC、ODBC/DSN、云厂商 URL、多主机/故障转移、服务发现、联网验证和完整驱动词典继续后置。Web 资产的快捷方式、截图、服务 Worker、远程抓取、商店发布、SVG/动图和任意尺寸批处理继续后置。发布与试用证据不阻塞内部功能开发，但仍是公开发布和产品状态提升的必要门槛。

## 维护规则

- 文档角色、验证阶梯和提交规则以 [AGENTS.md](../AGENTS.md) 为准；工具交付、发布和维护流程见 `.opencode/skills/`。
- 本文只保留当前快照；详细完成证据追加到[开发历史归档](development-history.md)，不在此重复。
- 只记录已有实现和测试证据；本地通过不得表述为公开发布或用户验证。
