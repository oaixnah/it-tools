# 综合 IT 工具站完整功能蓝图

## 产品定义

构建一个中英文、隐私优先、可离线使用的综合 IT 工具平台：

- 基础工具免费且无需登录，优先在浏览器本地处理。
- 本地历史、预设、批处理和已保存工作流属于免费基础能力；Pro 增加端到端加密工作流同步与受控 Automation API。
- Team/API 长期提供协作、自动化、监控与企业管理；当前 Team V1 只有无内容共享的区域权限治理。
- 广告仅用于非敏感免费页面，不进入核心操作区域。
- 覆盖开发者、运维、站长、设计与办公文件场景；不包含泛娱乐和通用 AI 内容生成。
- 本蓝图不划分开发阶段或优先级。
- 蓝图条目表示长期范围，不表示已经实现或验收；当前覆盖、工程验证、发布和产品证据必须分别以[开发进度](development-progress.md)的四维状态为准。

## 工具功能目录

### 1. 数据格式与转换

- JSON：格式化、压缩、校验、修复、树形查看、排序、转义、JSONPath/JMESPath 查询、Schema 校验与生成、Mock 数据生成。
- YAML、XML、TOML、INI、Properties：格式化、校验、互转。
- CSV/TSV：查看、筛选、排序、去重、列变换、合并拆分，与 JSON、Excel、SQL、Markdown 表格互转。
- JSON/YAML/XML 转 TypeScript、JavaScript、Go、Java、Python、C#、Rust 数据结构。
- XPath、XSLT、jq 表达式测试。
- 数据 Diff、结构 Diff、Patch 生成与应用。

### 2. 文本与代码

- 文本大小写、标题格式、camelCase、PascalCase、snake_case、kebab-case 转换。
- 行排序、去重、反转、筛选、编号、前后缀、空行清理、批量替换。
- 字符数、词数、行数、阅读时间、字符频率统计。
- 正则测试、替换、分组解释、常用表达式库。
- 文本 Diff、代码 Diff、合并冲突辅助。
- HTML、CSS、JavaScript、SQL、Markdown 格式化与压缩。
- Markdown 编辑、预览、目录生成、HTML 互转。
- Slug、Lorem Ipsum、ASCII Art、代码片段生成。
- Unicode 字符查询、不可见字符检测、文本编码检测。

### 3. 编码与解码

- Base64、Base32、Base58、Base64URL、Hex、Binary、ASCII。
- URL 编解码、查询字符串解析与构建。
- HTML Entity、Unicode Escape、JavaScript String Escape。
- Punycode、Quoted-printable、MIME Header。
- JWT、JWE、JWS 解码与结构检查。
- Protobuf、MessagePack、CBOR 查看与转换。
- Gzip、Deflate、Brotli 压缩与解压。

### 4. 生成器与密码学

- UUID v1/v4/v7、ULID、NanoID、Snowflake ID。
- 随机字符串、数字、Token、密码、Passphrase、测试数据。
- MD5、SHA 系列、BLAKE、CRC、HMAC、文件校验和；批量摘要以文件大小和摘要给出候选重复组，但不得宣称等同逐字节证明。
- AES、RSA、ECC 加解密与密钥生成。
- PEM、DER、PKCS 格式查看与转换。
- RSA/SSH 密钥、CSR、自签名证书生成。
- TOTP/HOTP 密钥与验证码。
- 密码强度、熵和泄露风险提示。
- SRI Hash、CSP Nonce、API Secret 生成；SRI 批量生成只应用于独立文件，不把单条校验 metadata 误用于整批。
- 敏感工具强制本地处理、禁用第三方广告和输入埋点。

### 5. 日期、数字与计算

- Unix 时间戳、ISO 8601、RFC 日期互转。
- 时区转换、世界时钟、日期差、工作日、年龄、倒计时。
- Cron 表达式生成、解析和执行时间预览。
- 数字进制、浮点表示、位运算、补码转换。
- 长度、面积、重量、温度、速度、压力、能量、数据容量单位换算。
- 百分比、比例、平均数、排列组合。
- 带宽、下载时间、存储容量、SLA 可用性计算。
- SemVer 比较、版本范围测试。
- Unix 权限与 chmod 计算。

### 6. Web 与 API

- HTTP 请求客户端，支持方法、参数、Header、Cookie、认证、文件和请求历史。
- cURL、Fetch、Axios、Python、Go、Java 等请求代码互转。
- HTTP Header、Cookie、Cache-Control、CORS 分析。
- Webhook 临时接收、查看、重放和签名验证。
- SSE、WebSocket、GraphQL 请求调试。
- OpenAPI/Swagger 查看、校验、Mock、示例和客户端生成。
- HAR 文件查看、过滤和敏感信息清理。
- OAuth 2.0/OIDC、PKCE、Basic Auth 调试。
- MIME Type、Content-Type、User-Agent、IP 地址解析。
- URL 解析、规范化、比较和重定向链检测。
- API 响应断言、性能采样与定时监控。

### 7. 网络、域名与安全

- DNS 查询与传播检查。
- WHOIS、RDAP、域名可用性与到期查询。
- 公网 IP、反向 DNS、ASN、GeoIP 信息。
- Ping、Traceroute、端口连通性、TCP/TLS 握手检测。
- SSL 证书解析、配置检查、到期提醒。
- CIDR、IPv4/IPv6、子网掩码与地址范围计算。
- 邮件 DNS、SPF、DKIM、DMARC、MX 检查。
- Redirect、HSTS、CSP、安全 Header 检查。
- robots.txt、security.txt、sitemap.xml 校验。
- URL、文本和代码中的 Secret/PII 本地扫描。
- 服务端网络工具必须配置 SSRF 防护、目标限制、超时、限流、审计和滥用检测。

### 8. 数据库与 DevOps

- SQL 格式化、压缩、语法检查、方言转换。
- SQL 与 CSV/JSON 互转、INSERT/DDL 生成。
- 数据库连接字符串解析与脱敏。
- Redis 命令、MongoDB 查询、GraphQL 查询格式化。
- Dockerfile、Docker Compose、Kubernetes YAML 校验。
- Nginx、Apache、Caddy 配置生成与检查。
- `.env` 编辑、比较、去重和敏感值遮盖。
- Gitignore、EditorConfig、Prettier、ESLint 配置生成。
- Git 命令辅助、Commit Message、Conventional Commit 校验。
- Crontab、systemd、CI/CD 配置查看与模板生成。
- JWT/OAuth 配置、Cloud-init、Terraform 格式辅助。

### 9. 站长与 SEO

- Meta Tag、Open Graph、Twitter Card 生成与预览。
- Schema.org/JSON-LD 生成与校验。
- robots.txt、sitemap.xml、RSS/Atom 生成。
- Canonical、hreflang、重定向规则生成。
- 页面标题和描述长度检查。
- URL、UTM 参数和短链生成。
- Broken Link、状态码、重定向链检查。
- SERP、社交分享、移动端预览。
- Favicon、Web App Manifest、PWA 图标生成。
- HTML 语义、可访问性和基础性能检查。
- 网站 Header、Cookie、安全策略综合报告。

### 10. 图片与设计

- 图片压缩、缩放、裁剪、旋转、翻转、批量处理。
- PNG、JPEG、WebP、AVIF、GIF、BMP、ICO 格式转换。
- SVG 查看、格式化、压缩、转 PNG、Data URI。
- EXIF 查看、定位信息提醒与元数据清除。
- 图片取色、调色板、渐变、阴影、圆角生成。
- HEX、RGB、HSL、HSV、CMYK、OKLCH 颜色转换。
- 对比度和 WCAG 可访问性检查。
- Favicon、App Icon、占位图、社交分享图生成。
- 二维码叠图、水印、马赛克、背景移除。
- OCR、图片文字提取和简单截图标注。
- 动图拆帧、拼图、Sprite Sheet 生成。

### 11. PDF、文档与文件

- PDF 合并、拆分、旋转、排序、压缩、加水印。
- PDF 页面删除、提取、图片互转、文本提取。
- PDF 元数据查看与清除、密码保护、解锁、脱敏。
- 图片转 PDF、Markdown/HTML 转 PDF。
- Word、Excel、PowerPoint、OpenDocument 基础预览与格式转换。
- CSV/Excel 数据清理与表格转换。
- 文件 Hash、MIME、Magic Number、编码和元数据检测。
- ZIP/TAR/Gzip 浏览、压缩和解压。
- 文件分片、合并、批量重命名和重复文件检测。
- 文件比较、Hex Viewer、二进制文本提取。

### 12. 二维码与条码

- QR Code 生成、扫描、美化、纠错级别设置。
- Wi-Fi、联系人、日历、邮件、电话、地理位置二维码。
- Code 128、Code 39、EAN、UPC、Data Matrix、PDF417 生成与识别。
- 批量标签生成和打印版式导出。

### 13. AI 开发辅助

- LLM Tokenizer 与上下文长度估算。
- Prompt 版本 Diff、变量模板和测试用例管理。
- JSON Schema、结构化输出和 Tool Calling 定义生成。
- 模型 API 请求构建、流式响应查看和敏感信息遮盖。
- Token 成本估算与多模型响应比较。
- Embedding 向量查看、相似度和距离计算。
- 不提供通用写作、绘画或娱乐型 AI 生成功能。

## 通用工具体验

- 全站搜索、分类、标签、收藏、最近使用和热门工具。
- 自动识别粘贴内容并推荐工具。
- 统一输入/输出面板、实时处理、撤销重做、示例数据和错误定位。
- 拖放、粘贴、文件上传、批量处理、复制、下载和导出。
- 文件类型批处理必须保持逐文件受控头部读取，区分 Magic 证据与扩展名/MIME 声明，并在部分失败时保留其他成功报告。
- 大输入使用 Web Worker，显示进度并允许取消。
- 多标签工作区、分屏、快捷键和命令面板。
- 输入结果可直接发送到另一个兼容工具。
- 文件结果传递必须校验显式类型与大小，只保留在当前应用内存；待接收交接需过期，默认不进入草稿、预设、历史或同步。
- 明暗主题、跟随系统、高对比度、响应式布局和无障碍操作。
- 中英文界面、语言自动识别、本地化 URL 和单位格式。
- PWA 安装、离线工具包、断网状态提示。
- 每个工具显示“本地处理”“需要联网”“数据保留时间”等隐私标签。
- 示例、使用说明、FAQ、相关工具、更新记录和反馈入口。
- 反馈必须由用户主动提交，不得读取工具输入、剪贴板、草稿、历史或文件；联系邮箱必须单独授权，服务商和保留边界需在提交前披露。

## 工作区与自动化

- 本地历史、收藏、预设、草稿、标签和搜索。
- 首版本地工作流只保存 2–8 个兼容工具的线性顺序与端口连接，启动后在当前文档内引导用户逐步确认传输，不保存工具内容、跨刷新恢复或自动执行；支持本地管理和严格 JSON 导入导出。
- 高级自定义工作流规划支持分支、合并、变量和条件节点，不得把该规划表述为现有能力。
- 工作流输入输出类型检查及不兼容提示。
- 批量文件、批量文本和文件夹任务。
- 定时任务、Webhook 触发、API 触发和运行日志。
- 工作区导入导出、加密备份和跨设备同步。
- 分享仅配置、分享脱敏样例或加密分享完整内容。
- CLI、浏览器扩展和桌面快捷入口。
- 所有历史默认本地保存，云同步必须由用户主动开启。
- Pro 首个纵向切片只同步端到端加密的已保存工作流配置，不同步工具输入、输出、文件、密钥、草稿、预设或历史；密钥由客户端生成并由用户恢复，服务端不得取得明文。客户端启用、恢复、增量协调、离线待办和显式冲突体验已实现，服务端密文/墓碑 API 仍默认关闭且未连接真实数据面，因此跨设备同步尚未公开上线。完整边界见[Pro 价值路径与加密工作流同步契约](adr/2026-08-02-pro-value-contract.md)。
- Pro 第二个纵向切片实现受控 JSON Automation API：调用者明确提交的 JSON 在所属区域服务器内存处理，输入/输出不持久化；浏览器生成的 Key 只显示一次，服务端仅保存区域 HMAC、安全前缀、请求指纹和用量时间戳。当前只允许国际区配置，开关默认关闭；中国大陆区等待独立国内支付权益和数据面。定时、Webhook、任意工具执行和运行日志仍未实现，完整边界见 [JSON Automation API V1](automation-api.md)。
- Team 第一个切片只实现区域空间、成员、Owner/Admin/Member/Viewer、一次性邀请与元数据审计的权限治理；不共享工具内容、文件、工作流或 API Key。当前只允许国际区配置且默认关闭，完整边界见 [Team spaces access governance V1](team-spaces.md)。

## 账户、会员与团队

| 能力 | 免费 | Pro | Team/API |
| --- | --- | --- | --- |
| 基础本地工具 | 完整 | 完整 | 完整 |
| 广告 | 少量 | 无 | 无 |
| 本地历史与收藏 | 完整 | 完整 | 完整 |
| 预设、批处理、工作流 | 完整 | 完整 | 完整 |
| 加密云同步 | — | 支持 | 支持 |
| API 与定时任务 | — | 基础额度 | 高额度 |
| 团队协作与权限 | — | — | 支持 |
| 网络监控 | — | 可选 | 支持 |

现有无需登录的本地能力不得追溯性收费墙限制。当前已有账号/会话、Stripe 账单投影、短期 Pro/Team 权益、E2EE 同步 V1、受控 JSON Automation API V1、Team 权限治理 V1，以及逐区脱敏配置/迁移预检，但销售及所有服务端能力默认关闭，真实数据面未上线；团队内容共享、定时和用户业务监控仍是长期规划，以[开发进度](development-progress.md)为准。

双语 `/{locale}/pro` 方案页已经把免费不退化、USD 5 月付/48 年付、14 天无卡试用、同步/API 额度、降级出口、国际新加坡与中国大陆独立区域以及 Team 未售状态集中呈现；页面根据严格部署配置显示可订阅、方案预览或大陆暂不可用，并加入离线包。它不代表销售或真实区域服务已上线。

上下文升级入口只允许出现在加密工作流同步和 Automation API 的真实权益边界：未登录或 Free 用户可以了解 Pro，同时必须明确本地工作流与本地 JSON Formatter 保持完整免费；已有 Pro/Team 但当前权益、账单、区域或服务不可用时不得再次显示升级提示。普通本地工具不加入插屏、弹窗或打断式付费提示。

- 邮箱、OAuth、Passkey 登录及设备和会话管理。
- 个人资料、语言、主题、隐私和通知设置。
- 月付、年付、试用、优惠码、账单、发票、取消和退款流程。
- 首个 Pro 商业方案已确认：国际区采用同源 Better Auth、Supabase PostgreSQL、Resend 与 Stripe，14 天无卡试用、欠费 7 天只读、取消后 30 天只读出口；账号/会话、账单权益、同步客户端/服务端和密钥重置/账号删除 V1 已实现但真实供应商尚未连接，销售在区域删除账本、备份恢复重放及生产安全和运营门槛完成前保持关闭。中国大陆区使用独立应用及数据、邮件、验证、支付、反馈、备份和日志平面，详见[供应商决策](adr/2026-08-02-pro-provider-decision.md)。
- 用量、额度、超额提示和套餐变更。
- 团队空间、七天一次性邀请、Owner/Admin/Member/Viewer 权限和元数据审计已实现；所有权转移、群组、域名和内容共享未实现。
- 共享预设、工作流、监控任务和 API Key。
- 团队权限事件已有 90 天/页面最近 20 条的元数据审计；成员用量和域名验证仍规划中。
- 企业 SSO、SCIM、数据保留策略和定制合同。

## API、监控与通知

- JSON Formatter REST API、一次性显示的区域 HMAC API Key、90 天到期、撤销、幂等、滚动小时限流和当前/上一个密钥的无中断轮换已实现；多工具作用域和 IP 白名单仍规划中。
- SDK、OpenAPI 文档、代码示例、请求日志和用量面板。
- 幂等键、版本管理、速率限制和错误码规范。
- 网站/API 可用性、SSL、域名、DNS、Cron Heartbeat、关键字监控。
- 多地区探测、重试、连续失败确认和维护窗口。
- 邮件、站内、浏览器推送、Webhook、Slack/Discord 通知。
- 告警确认、升级策略、事件历史和公开状态页。

## 商业化与增长

- 工具页底部、内容侧栏等统一广告插槽。
- 敏感工具、付费用户和未同意广告 Cookie 的用户不加载广告。
- 广告频控、布局稳定性、屏蔽恢复和收入实验。
- 云服务、安全、开发工具等垂直赞助位。
- 联盟链接标识、跳转统计和佣金披露。
- Pro 候补、试用、升级提示和功能权益对比。
- 工具落地页、分类页、教程、术语库、模板库和替代品页面。
- Sitemap、结构化数据、Canonical、hreflang 和动态 Metadata。
- 邀请奖励、推荐计划、Newsletter、更新日志和工具需求投票。

## 管理与运营后台

- 工具注册、上下线、分类、排序、推荐和地区可见性。
- SEO 文案、FAQ、教程、模板和多语言内容管理。
- 用户、团队、订阅、账单、退款和权益管理。
- 广告位、赞助活动、联盟链接和实验配置。
- Feature Flag、灰度发布、套餐额度和系统参数。
- API、队列、监控任务、失败记录和限流管理。
- 滥用检测、IP/账号封禁、申诉和安全审计。
- 客服工单、反馈、工具需求、公告和状态事件。
- 匿名使用漏斗、搜索词、工具完成率、复访率和转化分析。
- 分析事件严禁包含用户输入、文件内容、密钥或完整 URL 参数。

## 公共接口与核心类型

- `ToolDefinition`：slug、名称、分类、关键词、执行模式、敏感级别、输入输出类型、套餐要求、SEO 信息和关联工具。
- `ToolExecutor<Input, Output>`：验证、执行、进度、取消、错误和文件导出契约；转换逻辑与 React 解耦。
- `ExecutionMode`：`local | server | hybrid`。
- `Sensitivity`：`normal | personal | secret`，控制日志、广告、历史和分享策略。
- `WorkflowDefinition`：节点、连接、变量、条件、输入输出映射和版本。
- `Capability`：广告、历史、批处理、同步、API、监控、团队等统一权益判断。
- 所有服务端 API 统一返回请求 ID、结构化错误、额度信息和重试建议。
- 注册表统一驱动路由、导航、搜索、Metadata、Sitemap、相关工具、权限和广告策略。

## 测试与验收

- 每个工具覆盖正常、空、错误、边界、大输入、Unicode 和文件场景。
- 验证复制、下载、批处理、取消、历史恢复和工具间传递。
- 本地工具断网仍可运行，且网络面板无输入数据上传。
- 敏感页面不加载广告脚本，不记录输入，不默认保存历史。
- 服务端工具验证 SSRF、超时、限流、重试、并发和滥用防护。
- 验证免费、Pro、Team 权益、额度、升级、降级和取消订阅。
- 工作流验证类型不匹配、节点失败、部分完成和版本兼容。
- 验证 SEO Metadata、结构化数据、Sitemap、多语言和分享预览。
- 覆盖桌面与移动端、键盘操作、屏幕阅读器和主流浏览器。
- 核心转换逻辑使用 Vitest，关键工具与付费流程使用 Playwright。

## 明确假设

- 基础转换工具永久保留可用的免费版本，会员不以锁死单次工具为主要卖点。
- 商业化同时采用广告、Pro、Team/API、监控和垂直赞助。
- 用户输入默认不上传；必须联网的工具明确提示处理方式和保留期限。
- 首发架构为 Next.js App Router、TypeScript、shadcn/ui，默认 Server Components。
- 功能范围不包括社交社区、内容交易市场、通用云盘、视频编辑和泛娱乐 AI。
