# IT Tools 开发进度与路线图

> 本文档只记录当前实现、质量证据、活跃风险和近期路线。当前未提交工作的恢复入口是[当前开发交接](active-development.md)，长期范围见[产品蓝图](product-blueprint.md)，候选排序见[路线图决策框架](roadmap-decision-framework.md)，详细完成记录见默认不读取的[开发历史归档](development-history.md)。

## 项目快照

| 项目     | 当前值             |
| -------- | ------------------ |
| 最近更新 | 2026-08-01         |
| 发布阶段 | 尚未公开发布       |
| 当前主线 | 多制式本地条码模块 |
| 最近完成 | Retail Barcode     |
| 下一交付 | Matrix Barcode     |

项目不使用整体完成百分比，也不用单一“完成”混淆实现、验证、发布和产品价值。

| 维度 | 当前判定                                    |
| ---- | ------------------------------------------- |
| 实现 | Linear、Retail 已交付；注册为 127 个工具    |
| 验证 | 核心、组件、桌面、移动、axe、构建与离线通过 |
| 发布 | 候选；尚未形成 Go/No-Go 结论                |
| 产品 | 未验证；目前只有假设与内部证据              |

没有目标用户证据时，产品状态不得提升为“试用验证”或“真实使用验证”。

## 当前能力

### 工具覆盖

工具数量、分类、端口和关系以 `src/lib/tools/registry.ts` 为唯一实现来源；本表只记录当前阶段的覆盖判断。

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
| 二维码与条码     | 当前模块开发；蓝图部分覆盖     | 本地结构化二维码、Code 128/39 及 EAN/UPC 条码，受控外观和 SVG/PNG 导出          | 假设与内部验证 |
| 图片与设计       | 当前模块完成；蓝图部分覆盖     | 栅格图片、颜色与可访问性，以及严格净化先行的 SVG 查看、格式化与本地转换         | 假设与内部验证 |
| PDF、文档与文件  | 当前模块开发；蓝图部分覆盖     | 本地 PDF 与文件检查；ZIP/TAR/Gzip 归档创建和选择性提取进入当前模块              | 假设与内部验证 |
| AI 开发辅助      | 当前模块完成；蓝图部分覆盖     | 三模型目录、Token/上下文、Diff、变量模板、严格定义及版本化成本估算              | 假设与内部验证 |

当前注册 127 个本地工具，全部已有生产冷启动离线证据。Linear 与 Retail Barcode Generator 已纵向交付；下一步纵向交付 Matrix Barcode Generator。

### 关键行为与隐私边界

- 注册表统一驱动双语动态路由、分类导航、搜索、Metadata、相关工具、敏感级别和工作区端口。
- 转换逻辑与 React 分离；大输入和密码学任务通过可取消、带超时的本地 Worker 执行。
- 用户输入默认不上传，当前没有账户、分析、广告或其他需要发送工具内容的服务端路径。
- 执行历史和草稿默认关闭；`personal` 数据需要额外确认，`secret` 数据只在当前会话内存保留。
- 私钥、HMAC Key、OTP 密钥、密钥文件和原始文件字节不得进入草稿、预设、历史、日志或工具传递。
- AES 密钥、AAD、IV、原始字段和文件内容不持久化；工作区只传递明文或规范 JSON 包。
- 数字签名与 JWS 的密码学有效性始终与证书信任、载荷可信度和业务授权分开表述。
- X.509 和 CSR 能力只做本地结构及签名检查，不评价系统信任、完整证书链、主机名或吊销。
- PWA 新版本等待用户确认，不自动刷新并丢失未持久化输入；大 Worker 和模型优先按需缓存。
- 双语工具路由在线保持 SSR；未预热工具断网时由对应语言的[离线工具壳](pwa-offline-architecture.md)恢复。

### 平台能力

| 模块                      | 实现         | 验证         | 发布 | 产品   | 主要缺口                                           |
| ------------------------- | ------------ | ------------ | ---- | ------ | -------------------------------------------------- |
| 通用工具体验              | 部分实现     | 工程基线通过 | 候选 | 未验证 | 通用粘贴/拖放、撤销重做、帮助反馈、批处理          |
| 本地工作区与连续工作流    | 当前范围完整 | 工程基线通过 | 候选 | 未验证 | 文件/二进制传递、多输入映射、多标签/分屏、工作流图 |
| PWA 与隐私边界            | 当前范围完整 | 工程基线通过 | 候选 | 未验证 | 发布前人工隐私复核                                 |
| 账户、会员、团队与云同步  | 未开始       | 未验证       | 阻塞 | 未验证 | 明确后置                                           |
| API、监控、通知与运营后台 | 未开始       | 未验证       | 阻塞 | 未验证 | 明确后置，且需要服务端安全模型                     |

工作区支持版本化草稿、安全预设和内存文本结果传递；`secret` 数据保持会话级隔离。文件、二进制、多输入映射、自动执行、批处理、分屏、工作流图、账户和云同步不属于当前范围。

### 发布证据

- [发布候选就绪清单](release-readiness-checklist.md)统一记录候选提交、本地与远端质量、分支保护、人工无障碍、隐私、离线和 Go/No-Go 门槛。
- [首轮用户试用协议](usability-trial-protocol.md)包含三项中英文任务、匿名场次记录、完成率和问题分级。
- 当前尚未指定候选提交，人工清单和目标用户场次均未执行；发布保持“候选”，产品保持“未验证”。
- 当前环境没有已认证的 GitHub 管理通道；远端运行和分支保护必须由具有权限的人员验证并回填证据。

## 工程质量基线

### 分层门槛

- 开发循环：只运行受影响的 Vitest、组件或浏览器用例。
- 单工具纵向交付：内部核心、UI 和验收阶段连续完成；最终统一运行 lint、格式检查、受影响的单元/组件测试和目标 Chromium，用到路由、构建、公共契约或离线清单时只增加一次生产构建，并按契约增加定向移动端或生产离线用例。
- 每 3–5 个相关工具形成一个模块；模块收尾统一执行生产 PWA、模块 E2E、关键移动端、体积与注册表治理，不因单个工具完成而重复运行完整治理。
- PR CI：锁定依赖安装、lint、格式检查、覆盖率、生产构建和 Chromium E2E。
- `main`、`codex/dev`、每日定时和手动完整 CI：Chromium/移动端完整 E2E、Firefox/WebKit 冒烟和生产态 PWA。
- 发布候选：执行[发布候选就绪清单](release-readiness-checklist.md)中的完整自动化、人工隐私、无障碍、离线和试用门槛。
- 覆盖率阈值为 statements 70%、branches 60%、functions 66%、lines 71%，只允许提高。
- PWA 预算以 `config/pwa-budget.json` 为准：目标 128 条/14 MiB，警戒 132 条/15 MiB，硬上限 140 条/16 MiB；警戒状态进入模块治理清单，只有超过硬上限阻断构建。
- PWA 安装基准同时记录安装完成时间、真实 Cache Storage 条目和字节、相对已验证基线的增量，并继续以全部注册工具冷启动离线成功作为功能门槛。
- 本地 Vitest 最多使用 4 个 worker，本地 Playwright 最多使用 2 个 worker。

### 最近完整实测

以下证据包含 2026-07-30 完成的文件检查基础模块治理和表单控件契约修复；未受影响的完整质量证据保持不变。

| 检查                              | 当前结果                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm lint` / `pnpm format:check` | 通过                                                                                     |
| `pnpm test:unit`                  | 89 个逻辑测试文件、1,328 项通过                                                          |
| `pnpm test:component`             | 完整套件 99 个组件测试文件、447 项通过                                                   |
| `pnpm test:coverage`              | 94 个文件、706 项通过；73.68% / 65.06% / 72.98% / 75.86%                                 |
| 自动可访问性                      | 颜色四工具键盘/axe 定向 4 项通过；0 个 serious/critical 问题                             |
| `pnpm test:e2e`                   | 154 项中 147 项通过、7 项按条件跳过；覆盖桌面、移动端、Firefox、WebKit                   |
| `pnpm test:e2e:pwa`               | 28 项通过、28 项按条件跳过；82 个工具双语冷启动离线、工作区和 Worker 家族通过            |
| Color Converter 定向验收          | Unit/平台注册 4 文件 100 项、组件/工作区 2 文件 15 项；Chromium、Pixel 7、axe、PWA 通过  |
| Contrast Checker 定向验收         | Unit/平台注册 5 文件 115 项、组件/工作区 2 文件 9 项；Chromium、Pixel 7、axe、PWA 通过   |
| 日期工具模块治理                  | Unit 7 文件 121 项、组件 5 文件 25 项；Chromium/Pixel 7 10 项通过                        |
| 计算基础模块治理                  | Unit 6 文件 156 项、组件 4 文件 24 项；Chromium 8、Pixel 7 4 项通过                      |
| 开发者表达式与权限模块治理        | Unit 5 文件 169 项、组件 4 文件 21 项；Chromium 10、Pixel 7 3 项通过                     |
| 数字表示工具定向验收              | 核心 32 项、组件 6 项；Chromium 3 项、Pixel 7 1 项通过                                   |
| 单位换算工具定向验收              | 核心 31 项、组件 6 项；Chromium 3 项、Pixel 7 1 项通过                                   |
| 数学计算器定向验收                | 核心 33 项、组件 6 项；Chromium 5 项、Pixel 7 1 项通过                                   |
| 网络计算器定向验收                | 核心 25 项、组件 6 项；Chromium 5 项、Pixel 7 1 项通过                                   |
| Unix 权限定向验收                 | 核心 26 项、组件 5 项；Chromium 4 项、Pixel 7 1 项、PWA 1 项通过                         |
| SemVer 定向验收                   | 核心 66 项、组件 6 项；Chromium 3 项、Pixel 7 1 项、PWA 1 项通过                         |
| Cron 定向验收                     | 核心 27 项、组件 5 项；Chromium 3 项、Pixel 7 1 项、PWA 1 项通过                         |
| HTTP Header/Cookie 定向验收       | 核心/平台注册 46 项、组件 2 项；Chromium 2、Pixel 7 1、PWA 1 项通过                      |
| Cache-Control 定向验收            | 核心/平台注册 49 项、组件 2 项；Chromium 2、Pixel 7 1、PWA 1 项通过                      |
| CORS 定向验收                     | 核心/平台注册 51 项、组件 2 项；Chromium 2、Pixel 7 1、PWA 1 项通过                      |
| `.env Inspector` 定向验收         | 核心/平台注册 54 项、组件 4 项；Chromium、Pixel 7、axe、PWA 各 1 项通过                  |
| Dockerfile Analyzer 定向验收      | 核心/平台注册 62 项、组件 4 项；Chromium、Pixel 7、axe、PWA 各 1 项通过                  |
| Docker Compose Analyzer 定向验收  | 核心/平台注册 62 项、组件 4 项；Chromium 主流程与 axe 2 项、Pixel 7 和 PWA 各 1 项通过   |
| Kubernetes Analyzer 定向验收      | 核心/平台注册 64 项、组件 4 项；Chromium 主流程与 axe 2 项、Pixel 7 和 PWA 各 1 项通过   |
| IP Address Inspector 定向验收     | 完整 Unit 974 项、组件 4 项；Chromium/Pixel 7 主流程、axe、PWA 各 1 项通过               |
| CIDR & Subnet Calculator 定向验收 | 核心/注册/PWA 124 项、组件 4 项；Chromium/Pixel 7 主流程、axe、路由、PWA 通过            |
| IP Range Converter 定向验收       | 核心/注册/PWA 133 项、组件 4 项；Chromium/Pixel 7 主流程、axe、路由、PWA 通过            |
| CIDR Matcher 定向验收             | 核心/注册/搜索/PWA 146 项、组件 4 项；Chromium/Pixel 7、axe、全路由、PWA 通过            |
| Meta Tag Generator 定向验收       | 核心/注册/搜索 64 项、组件 4 项；Chromium/Pixel 7、axe、生产离线各通过                   |
| JSON-LD Workbench 定向验收        | 核心/注册/搜索 78 项、SEO 组件 9 项；Chromium/Pixel 7、axe、生产离线各通过               |
| robots.txt Workbench 定向验收     | 核心/注册/搜索 71 项、组件 5 项；Chromium/Pixel 7、axe、全路由、生产离线各通过           |
| Sitemap Workbench 定向验收        | 核心/注册/搜索 71 项、组件 4 项；Chromium/Pixel 7、axe、70 工具全路由、生产离线通过      |
| URL Inspector 定向验收            | 核心/注册 59 项、组件 4 项；Chromium/Pixel 7、axe、隐私、下载、历史、生产离线通过        |
| HTTP 策略诊断模块治理             | Unit 6 文件 59 项、组件 3 文件 6 项；Chromium 6、Pixel 7 3 项通过                        |
| DevOps 配置卫生模块治理           | Unit 8 文件 93 项、组件 4 文件 16 项；Chromium 9、Pixel 7 4 项通过                       |
| 网络地址基础模块治理              | Unit 定向 4 文件 151 项、组件 4 文件 16 项；Chromium 9、Pixel 7 4 项通过                 |
| SEO 元数据模块治理                | Unit 定向 7 文件 108 项、组件 4 文件 18 项；Chromium 8、Pixel 7 4 项通过                 |
| URL 与请求基础模块治理            | Unit 定向 6 文件 147 项、组件 4 文件 17 项；Chromium/Pixel 7 8 项通过                    |
| 结构化二维码内容模块治理          | Unit 定向 6 文件 73 项、组件 4 文件 20 项；Chromium/Pixel 7 8 项通过                     |
| 颜色与可访问性基础模块治理        | Unit 定向 8 文件 165 项、组件 4 文件 19 项；Chromium/Pixel 7 8 项、键盘/axe 4 项通过     |
| 文件检查基础模块治理              | Unit 12 文件 183 项、组件 5 文件 19 项；Chromium 8、Pixel 7 4、键盘/axe 4 项通过         |
| QR Code Generator 定向验收        | Unit 4 文件 91 项、组件 3 文件 16 项；Chromium、Pixel 7、axe、路由与生产离线通过         |
| Wi-Fi QR Generator 定向验收       | Unit 5 文件 109 项、组件 3 文件 10 项；Chromium、Pixel 7、axe、76 工具路由及生产离线通过 |
| 数据库连接串检查定向验收          | 核心/平台注册 3 文件 116 项、组件 4 项；Chromium、Pixel 7、键盘/axe、生产离线通过        |
| Contact QR Generator 定向验收     | QR Unit 7 文件 145 项、四工具组件 20 项；Chromium、Pixel 7、axe 与生产离线通过           |
| Calendar Event QR 定向验收        | 核心 17 项、组件 6 项；Chromium、Pixel 7、键盘/axe、历史、双下载与生产离线通过           |
| Text Encoding Inspector 定向验收  | 相关 Unit/组件 10 文件 153 项；Chromium、Pixel 7、键盘/axe、84 路由与生产离线通过        |
| Hex Viewer 定向验收               | 文件检查 14 文件 179 项；桌面、移动、axe、85 路由与生产离线通过                          |
| Archive Inspector 定向验收        | 文件检查 15 文件 188 项；Chromium 2、Pixel 7、键盘/axe、86 路由与生产离线通过            |
| LLM Tokenizer 定向验收            | 核心/组件/平台注册 6 文件 105 项；Chromium、Pixel 7、键盘/axe、生产离线通过              |
| Prompt Diff 定向验收              | 核心/组件/平台注册 8 文件 111 项；Chromium、Pixel 7、键盘/axe、生产离线通过              |
| Prompt Variable Template 定向验收 | 核心/组件/平台注册 4 文件 104 项；Chromium、Pixel 7、键盘/axe、生产离线通过              |
| OpenAI 严格定义定向验收           | 核心/组件/平台注册 4 文件 107 项；Chromium、Pixel 7、键盘/axe、生产离线通过              |
| SVG 安全处理模块治理              | 10 文件 176 项；桌面/Pixel 7 主流程 6 项、键盘/axe 3 项、完整 PWA 66 项通过              |
| Archive Creator 定向验收          | 5 文件 160 项；桌面/Pixel 7 主流程、键盘/axe、真实 ZIP 回读与生产离线通过                |
| Archive Entry Extractor 定向验收  | 8 文件 139 项；桌面/Pixel 7、键盘/axe、真实字节回读与生产离线通过                        |
| 本地归档工作流模块治理            | 10 文件 148 项；桌面/Pixel 7 共 9 项、键盘/axe、完整 PWA 68 项通过                       |
| Email QR Generator 定向验收       | 7 文件 146 项；桌面/Pixel 7、键盘/axe、下载、历史、网络哨兵与生产离线通过                |
| Phone QR Generator 定向验收       | 7 文件 153 项；桌面/Pixel 7、键盘/axe、规范化、下载、历史、网络哨兵与生产离线通过        |
| Geo QR Generator 定向验收         | 7 文件 160 项；桌面/Pixel 7、键盘/axe、规范坐标、下载、历史、网络哨兵与生产离线通过      |
| 通信与位置 QR 模块治理            | 13 文件 210 项；桌面/Pixel 7 共 11 项、键盘/axe、隐私哨兵、完整 PWA 71 项通过            |
| `pnpm build`                      | 通过；261 个静态页面、34 个 Serwist 条目                                                 |
| PWA 预缓存                        | 34 条、13,969,173 字节；最大块 2,983,467 字节，条目和字节均为目标档                      |

## 活跃风险

| 风险                         | 当前状态                                 | 控制与下一步                                  |
| ---------------------------- | ---------------------------------------- | --------------------------------------------- |
| 远端 CI 与分支保护证据缺失   | 仓库内基础设施已实现，当前环境无管理证据 | 管理员回填三次完整运行和两条分支保护证据      |
| 本地测试资源竞争             | 已按 Node/jsdom 分层并限制并发           | 日常定向验证；完整矩阵交给 CI 与发布节点      |
| Tokenizer 体积与准确性边界   | 2 条/约 3.25 MiB；本地仅计纯文本         | 已锁 Worker/上限；治理复核预算与排除项        |
| 自动可访问性验收不足         | 自动冒烟已覆盖关键界面，人工清单待跑     | 完成 Chromium 键盘和 Safari + VoiceOver 验证  |
| PWA 预缓存膨胀               | 34 条、13.32 MiB，全部目标档             | 条码模块预留最多 1 条和 1.5 MiB               |
| 注册表和大型工作台过大       | 持续存在，扩大任务读取面                 | 将热点拆分作为独立技术检查点，不与新功能混做  |
| 跨浏览器仅覆盖关键流程       | 持续存在                                 | 每日运行 Firefox/WebKit，按缺陷和用户证据扩展 |
| 产品价值缺少真实用户证据     | 协议已建立，招募和场次未开始             | 完成 5–8 名目标开发者试用                     |
| 本地数据模型缺少长期升级样本 | 可控                                     | 保持版本化、严格校验，并为升级补兼容测试      |

## 当前路线

### 近期内部方向

PWA 已从逐工具双语 HTML 预缓存迁移到两个语言工具壳；在线 SSR、SEO、URL 和运行时缓存保持不变，未预热工具断网时按路径恢复完整工作区。生产实测从 140 条、16,174,995 字节降至 28 条、5,923,971 字节，58 个工具的 116 条双语路由和 Worker 家族继续通过冷启动离线验收。

DevOps 配置卫生模块四工具已完成当前范围和模块治理。共享核心统一稳定诊断、严重度、位置或路径、汇总、始终脱敏报告和严格文件读取；注册表分类与关系、`secret` 会话边界、工作区端口、桌面、关键移动端、键盘/axe、完整冷启动离线和生产体积审计均通过。实现不解析外部上下文，不新增依赖、Worker、服务端处理或输入外发。

网络地址基础四工具已完成当前范围和模块治理。共享核心统一错误构造与 UTF-8 字节边界，并锁定严格地址、CIDR、规范范围、最小 CIDR、批量归属和网络关系语义；注册表、双语搜索、`personal` 隐私、历史、文本工作区、桌面、移动端、键盘/axe、完整生产离线和体积审计均通过。DNS、WHOIS/RDAP、GeoIP、探测、主机名解析、网络请求与服务端能力继续后置。

候选复评以 4.40 对 4.25 和 3.45 选择 SEO 元数据，URL 与请求基础和二维码内容工具继续后置；证据等级仍为假设。模块依次交付 Meta Tag Generator、JSON-LD Workbench、robots.txt Workbench 和 Sitemap Workbench，共享纯 TypeScript 的 URL 校验、稳定诊断、摘要与文本报告契约，并已新增 `webmaster-seo` 分类。全部输入为普通敏感级别且只在浏览器本地执行；远程抓取、搜索引擎提交、链接与重定向探测、在线词表和平台接口不在首版范围。

SEO 元数据四工具已完成当前范围和模块治理。内部共享可选文本、HTTP(S) URL、UTF-8 字节和稳定诊断辅助逻辑，四工具注册关系、双语搜索、`normal` 隐私、历史、文本工作区、桌面、移动端、键盘/axe、完整生产离线和体积审计均通过；公共类型、错误码、报告与确定性输出未改变。媒体 Sitemap、`.xml.gz`、远程抓取、搜索引擎提交、在线 Schema 和服务端能力继续后置。PWA 当前 28 条、6,890,980 字节，安装 665 ms，保持目标档；既有 Cron 组件契约失败保持独立。下一任务重新评分未完成候选并锁定下一组 3–5 个相关工具。

候选复评以 4.40 对 3.45 选择 URL 与请求基础，二维码内容工具继续后置；证据等级仍为假设。模块依次交付 URL Inspector、HTTP Request Builder、cURL Request Converter 和 Request Code Generator，共享纯 TypeScript 的 URL、方法、有序字段与参数、原始正文、稳定诊断和确定性文本输出契约。四工具按 `secret` 会话边界仅在本地处理；不发送请求、不执行 shell，不持久化敏感载荷，也不新增依赖、Worker 或服务端能力。

URL Inspector 已纵向交付：共享请求基础契约覆盖版本化方法、绝对 URL、有序 Header/查询参数和可选正文；首工具完成 WHATWG 规范序列化、结构报告、request-target 与三类比较，并拒绝嵌入凭据。`secret` 会话历史、文本工作区、桌面、Pixel 7、键盘/axe、隐私和生产冷启动离线均通过；PWA 实测 28 条、6,925,852 字节，最大块 2,270,182 字节，保持目标档。下一任务纵向交付 HTTP Request Builder。

HTTP Request Builder 已纵向交付：共享请求模型新增运行时校验和确定性 HTTP/1.1 序列化，URL 原查询在前、结构化参数随后追加，重复项与空值保留；缺失时从最终 URL 补 `Host`，显式 Header 顺序和值保持不变。方法/Header token、字段值控制字符、16 KiB URL 与 256 KiB 完整请求边界均已锁定。双语结构化工作台、`.http` 下载、`secret` 会话历史和文本工作区，以及 Chromium、Pixel 7、键盘/axe、持久化排除和生产冷启动离线均通过；PWA 实测 28 条、6,962,612 字节，最大块 2,283,236 字节，保持目标档。下一任务纵向交付 cURL Request Converter。

cURL Request Converter 已纵向交付：非执行型 tokenizer 只接受位置 URL、`-X/--request`、重复 `-H/--header` 和受限 `-d/--data/--data-raw`，安全处理引号、转义、空值和重复正文，并拒绝文件引用、未知选项、shell 展开、操作符与 glob。共享模型可生成稳定多行 cURL；双语工作台、`.sh` 下载、`secret` 会话历史和文本工作区，以及 Chromium、Pixel 7、键盘/axe、持久化排除和生产冷启动离线均通过。生产构建 157 个静态页面；PWA 实测 28 条、6,997,295 字节，最大块 2,295,276 字节，保持目标档。下一任务纵向交付 Request Code Generator。

Request Code Generator 已纵向交付：共享请求模型可生成确定性的 Fetch、Axios、Python requests、Go net/http 和 Java HttpClient 代码，并保持最终 URL、方法、Header 输入顺序和无正文/空正文区别；目标运行时无法无损表达的重复或受限 Header、Fetch 方法与正文组合均以稳定字段诊断阻止，不静默合并或删除。双语结构化工作台、目标切换、代码复制下载、`secret` 会话历史和文本工作区，以及 Chromium、Pixel 7、键盘/axe、持久化排除和生产冷启动离线均通过。生产构建 159 个静态页面；PWA 实测 28 条、7,044,573 字节，最大块 2,313,594 字节，保持目标档。下一任务执行 URL 与请求基础模块治理。

URL 与请求基础四工具已完成当前范围和模块治理。内部统一错误构造与 UTF-8 字节计数，公共请求模型、限制、错误路径、报告和确定性输出保持不变；四工具注册关系、双语搜索、`secret` 会话边界、文本工作区、桌面、移动端、键盘/axe、完整生产离线和体积审计均通过。不发送请求、不执行 shell 或生成代码，也不新增依赖、Worker 或服务端能力。PWA 当前 28 条、7,044,391 字节，安装 683 ms，保持目标档；既有 Cron 组件契约失败继续独立。下一任务重新评分未完成候选并锁定下一组 3–5 个相关工具。

候选复评确认二维码内容工具以 3.45 分和“假设”证据等级成为当前唯一成熟的未完成候选。模块新增 `qr-barcode` 分类，依次交付 QR Code Generator、Wi-Fi QR Generator、Contact QR Generator 和 Calendar Event QR Generator，共享纯 TypeScript 的字段错误、UTF-8 字节、容量失败、内容序列化和 SVG/PNG 渲染契约。通用文本与 Wi-Fi 按 `secret` 且不持久化，联系人和日历按 `personal` 且仅在用户允许时保留会话历史；扫描、图片解码、其他条码、批量打印、Logo 叠图和外部 URL 获取继续后置。

QR Code Generator 已纵向交付：版本 1 输入锁定非空 UTF-8 文本、L/M/Q/H 纠错、0–16 模块边距和不同的六位十六进制前景/背景色；容量探测稳定映射版本 40 溢出，SVG 与 scale 8 PNG 由现有 `qrcode` 本地渲染。双语工作台、双格式下载、`secret` 无持久化工作区、Chromium、Pixel 7、键盘/axe、75 工具双语冷启动离线和生产离线执行均通过。生产构建 161 个静态页面；PWA 实测 28 条、7,077,942 字节，最大块 2,322,940 字节，保持目标档。下一任务纵向交付 Wi-Fi QR Generator。

Wi-Fi QR Generator 已纵向交付：版本 1 模型确定性序列化开放、WPA/WPA2 Personal 与 WEP 网络，SSID 保留原值并限制为 1–32 UTF-8 字节，反斜杠、分号、逗号、双引号和冒号按 Wi-Fi 载荷约定转义；受保护网络要求密码，开放网络禁止密码。双语工作台、隐藏网络、二维码外观、双格式下载、`secret` 无持久化载荷工作区、Chromium、Pixel 7、键盘/axe、76 工具双语冷启动离线和生产离线执行均通过。生产构建 163 个静态页面；PWA 实测 28 条、7,114,638 字节，最大块 2,334,976 字节，保持目标档。下一任务纵向交付 Contact QR Generator。

Contact QR Generator 已纵向交付：版本 1 模型确定性生成 vCard 3.0，固定 `N`/`FN`，支持组织、单项电话/邮箱/HTTP(S) URL 和结构化地址，使用 CRLF、文本转义及 UTF-8 安全的 75 字节折行；显示名必填，空可选字段省略，稳定诊断覆盖邮箱、URL、电话控制字符、地址结构、容量和渲染失败。双语工作台、二维码外观安全预设、SVG/PNG、`personal` 显式历史与恢复、文本工作区、Chromium、Pixel 7、键盘/axe 和生产冷启动离线均通过。生产构建 165 个静态页面；PWA 实测 28 条、7,158,823 字节，最大块 2,350,619 字节，保持目标档。下一任务纵向交付 Calendar Event QR Generator。

Calendar Event QR Generator 已纵向交付：版本 1 判别模型确定性生成精简 iCalendar 2.0 `VCALENDAR/VEVENT`，支持 UTC、显式 IANA `TZID`、定时事件和包含式全天结束日期，以及可选地点、描述和 HTTP(S) URL。文本使用 CRLF、稳定字段顺序、转义与 UTF-8 安全的 75 字节折行；重复或不存在的当地时间、非法区间、日期上限、URL、容量和渲染失败均有稳定字段诊断。双语工作台、二维码外观安全预设、SVG/PNG、`personal` 显式历史与恢复、文本工作区、Chromium、Pixel 7、键盘/axe 和生产冷启动离线均通过。生产构建 167 个静态页面；PWA 实测 28 条、7,216,301 字节，最大块 2,372,905 字节，保持目标档。下一任务执行结构化二维码内容模块治理。

结构化二维码内容四工具已完成当前范围和模块治理。内部统一错误构造、UTF-8 字节计数、结构化文本规范化、75 字节安全折行和载荷容量错误映射；四工具公共类型、载荷、错误路径和确定性输出保持不变。模块补齐共享小尺寸数字/颜色控件及 78 工具离线计数契约，注册关系、双语搜索、`secret`/`personal` 会话边界、桌面、移动端、键盘/axe、完整生产离线和体积审计均通过。PWA 当前 28 条、7,217,719 字节，安装 646 ms，保持目标档；既有 Cron 组件契约失败继续独立。下一任务重新评分未完成候选并锁定下一组 3–5 个相关工具。

候选复评以 4.30 对 4.25 和 3.15 选择颜色与可访问性基础，文件检查基础和 AI 开发辅助继续后置；证据等级仍为假设。模块规划新增 `image-design` 分类，依次交付 Color Converter、Contrast Checker、Color Palette Generator 和 CSS Gradient Generator，共享纯 TypeScript 的 sRGB/线性 RGB、Alpha、HEX/RGB/HSL/HSV/通用 CMYK/OKLCH 转换、确定性舍入、稳定诊断、相对亮度、WCAG 2.2 对比度和 CSS/JSON 导出契约。四工具按 `normal` 在本地处理并可使用显式历史；图片取色、ICC 与广色域配置、APCA、色觉模拟、AI 调色板、栅格导出和远程资源继续后置。PWA 以 28 条、7,217,719 字节为规划基线，模块预留不超过 4 条和 512 KiB；下一任务纵向交付 Color Converter。

Color Converter 已纵向交付：版本 1 结构化输入覆盖 `#RGB/#RGBA/#RRGGBB/#RRGGBBAA`、RGB、HSL、HSV、通用 CMYK 和 OKLCH，以线性 sRGB/D65 为转换枢纽并保留 Alpha；固定精度、字段顺序、负零和无色相口径，非有限、越界及真实超出 sRGB 的 OKLCH 均返回稳定字段诊断且不裁剪。双语工作台、颜色预览、逐项复制、标准 CSS/完整 JSON 下载、`normal` 显式历史、HEX 文本输入和 JSON 工作区输出，以及 Chromium、Pixel 7、键盘/axe 与生产冷启动离线均通过。生产构建 169 个静态页面；PWA 实测 28 条、7,263,832 字节，最大块 2,389,816 字节，安装 692 ms，保持目标档。下一任务纵向交付 Contrast Checker。

Contrast Checker 已纵向交付：版本 1 接受三/四/六/八位 HEX 前景、不透明 HEX 背景和前景 Alpha，嵌入 Alpha 优先；半透明前景按 sRGB 合成后计算 WCAG 2.2 相对亮度与原始对比度，普通/大文本 AA、AAA 不使用舍入值判定。双语预览、颜色交换、确定性 JSON 复制下载、`normal` 显式历史、前景 HEX 文本输入和 JSON 工作区输出，以及 Chromium、Pixel 7、键盘/axe 与生产冷启动离线均通过。生产构建 171 个静态页面；PWA 构建报告为 28 条、7,298,348 字节，最大块 2,400,871 字节，保持目标档。下一任务纵向交付 Color Palette Generator。

Color Palette Generator 已纵向交付：版本 1 接受不透明三/六位 HEX、单色/类似色/互补色/三角色与每组 3–12 步，按稳定 anchor 顺序生成 `L=0.95→0.20` 的 OKLCH 色阶；超出 sRGB 时以固定迭代只降低 chroma，并在色块和 JSON 中显式披露。双语分组预览、逐色复制、稳定 CSS/JSON、`normal` 显式历史、种子 HEX 文本输入和 JSON 工作区输出，以及 Chromium、Pixel 7、键盘/axe 与生产冷启动离线均通过。生产构建 173 个静态页面；PWA 构建报告为 28 条、7,334,593 字节，最大块 2,412,510 字节，保持目标档。下一任务纵向交付 CSS Gradient Generator。

CSS Gradient Generator 已纵向交付：版本 1 结构化支持 `0–360°` 线性渐变、circle/ellipse 与九个位置预设的径向渐变，以及 2–12 个带 Alpha HEX 色标；位置限制 `0–100%`，按位置和原始索引稳定排序并保留同位硬边，非法颜色、角度、形状、位置及色标路径均明确诊断。双语逐项编辑、真实预览、稳定 CSS/JSON、`normal` 显式历史、首色标 HEX 文本输入和 JSON 工作区输出，以及 Chromium、Pixel 7、键盘/axe 与生产冷启动离线均通过。生产构建 175 个静态页面；PWA 构建报告为 28 条、7,377,833 字节，最大块 2,427,603 字节，保持目标档。下一任务执行颜色与可访问性基础四工具模块治理。

颜色与可访问性基础四工具已完成当前范围和模块治理。内部统一类型安全的稳定错误构造，并直接锁定 HEX/Alpha、数值、格式、色相、sRGB/OKLCH、色域和亮度基础；四工具公共类型、精度、字段路径、CSS/JSON、历史和工作区契约保持不变。注册关系、双语搜索、`normal` 会话边界、桌面、移动端、键盘/axe、完整生产离线和体积审计均通过。PWA 当前 28 条、7,377,991 字节，最大块 2,427,682 字节且安装保持目标档；既有 Cron 组件契约失败继续独立。下一任务重新评分未完成候选并锁定下一组 3–5 个相关工具。

候选复评以 4.40 对 3.15 选择文件检查基础，AI 开发辅助继续后置；证据等级仍为假设。模块规划新增 `pdf-documents-files` 分类，依次交付 File Type Inspector、Text Encoding Inspector、Hex Viewer 和 Archive Inspector，共享可切片文件源、Magic 签名、稳定诊断、偏移/长度校验、取消/超时和脱敏报告契约。四工具按 `secret` 零持久化处理，不把文件名、原始字节、预览或报告写入本地工作区；单次读取限制 1 MiB，Magic 限制 64 KiB，归档限制 10,000 条目和 8 MiB 目录/头部数据。PWA 以 28 条、7,377,991 字节为规划基线，模块预留不超过 4 条和 512 KiB；下一任务纵向交付 File Type Inspector。

File Type Inspector 已纵向交付：版本 1 使用固定顺序、偏移和结构校验识别常见图片、PDF、归档、音视频容器、字体、ELF/PE/Mach-O、SQLite 与 WebAssembly；专用格式优先于通用容器，多重强匹配明确返回歧义，扩展名或 MIME 不单独断言真实类型。共享 Worker 只切片读取最多 64 KiB，支持取消和 30 秒超时；双语报告、JSON 复制下载、`secret` 零持久化、Chromium、Pixel 7、键盘/axe 与生产冷启动离线均通过。生产构建 177 个静态页面；PWA 实测 29 条、7,420,929 字节，最大块 2,438,786 字节，保持目标档。下一任务纵向交付 Text Encoding Inspector。

Text Encoding Inspector 已纵向交付：版本 1 按 BOM、严格 UTF-8、无 BOM UTF-16/32 结构、ASCII 歧义和 `chardet` 统计候选分级，UTF-32 使用本地严格标量解码，切片边界安全移除不完整 UTF 码元。共享 Worker 只读前 256 KiB，预览限制 16 KiB/4,096 字符且与确定性 JSON 报告分离；双语界面、固定名下载、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、84 路由和生产冷启动离线均通过。生产构建 179 个静态页面；PWA 实测 29 条、7,501,842 字节，最大块 2,449,557 字节，保持目标档。下一任务纵向交付 Hex Viewer。

Hex Viewer 已纵向交付：版本 1 固定每页 256 字节、每行 16 字节，使用文件大小确定稳定大写地址宽度，并以点号替代不可打印 ASCII；支持任意十进制或 `0x` 偏移、首页、前后页及末页。共享 Worker 只返回格式化页面和确定性文本，不返回原始字节对象；双语工作台、具名可聚焦滚动区域、固定名复制下载、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、85 路由和生产冷启动离线均通过。生产构建 181 个静态页面；PWA 实测 29 条、7,534,007 字节，最大块 2,458,902 字节，保持目标档。下一任务纵向交付 Archive Inspector。

Archive Inspector 已纵向交付：版本 1 只读解析 ZIP 中央目录、TAR 头部及 Gzip 头尾元数据，不解压内容；固定最多 10,000 个条目、8 MiB 目录/头部数据、1 MiB 单次切片和 30 秒执行上限，稳定诊断空文件、未知格式、截断、损坏、加密、ZIP64、多磁盘与资源超限。双语条目表、固定名 JSON、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、86 路由和生产冷启动离线均通过。生产构建 183 个静态页面；PWA 实测 29 条、7,575,629 字节，最大块 2,469,814 字节，保持目标档。下一任务执行文件检查基础模块治理。

文件检查基础四工具已完成当前范围和模块治理。共享 Worker 执行器从单工具目录提升到平台层，30 秒上限进入共享类型；新增模块契约锁定 1 MiB 单次切片、Magic/编码/预览/Hex/归档资源上限、四工具 `secret` 零持久化、互相关联和双语发现性。完整生产 PWA 同步确认文件检查 Worker 为第 5 个预缓存 Worker，并消除侧栏名称导致的旧测试定位歧义；四工具公共报告、诊断、UI 和隐私行为保持不变。Unit 12 文件 183 项、组件 5 文件 19 项、Chromium 8、Pixel 7 4、键盘/axe 4 项及完整 PWA 32 项通过；PWA 为 29 条、7,575,567 字节，最大块 2,469,775 字节，全部目标档。下一任务独立修复既有 Cron 组件契约失败。

表单控件契约修复已独立完成：Cron 预览数量输入补齐 `controlSize="sm"`，Request Code Generator 与 Wi-Fi QR Generator 的 Checkbox 标签统一共享紧凑样式，Sitemap Workbench 的原生选择框替换为共享 Select；全局静态契约同时支持受控 `fieldClass()` 标签辅助函数。定向 5 文件 19 项及完整组件 99 文件 447 项通过，lint 和格式检查通过；解析、生成、双语、隐私、注册表和 PWA 行为不变。下一任务重新评分未完成候选。

剩余候选复评确认 AI 开发辅助以 3.15 分和“假设”证据等级成为唯一未完成的成熟候选，但尚未实施就绪。仓库没有 LLM Tokenizer 依赖或模型到编码器的版本映射，没有模型目录、上下文与价格数据契约、来源、有效日期、生成产物、更新器或漂移测试。当前可自主实施的内部候选已清空；下一步需要产品锁定提供方/模型范围、Tokenizer 与未知模型策略、价格数据来源和版本化离线更新策略，再规划首个 3–5 工具模块。

用户已批准推荐契约，AI 开发辅助以 3.65 分进入实施。版本 1 数据基础锁定 GPT-5.6 Sol/Terra/Luna 三个具体模型、`@dqbd/tiktoken@1.0.22`/`o200k_base` 纯文本边界、USD/百万 Token、官方来源、`asOf`、上下文与输出上限、缓存和长上下文倍率；未知模型明确拒绝。规范源由受测生成器产生运行时快照，更新必须人工核对官方页面并审阅差异，应用运行时不联网。模块依次交付 Tokenizer、Prompt Diff、变量模板、结构化输出/Tool Calling 与成本估算，五工具按 `secret` 零持久化；PWA 预留最多 2 条和 4 MiB。下一任务纵向交付 LLM Tokenizer。

LLM Tokenizer 已纵向交付：固定 `o200k_base` 对纯文本执行本地计数，接受最多 1 MiB UTF-8，未知模型、空输入、超限和运行时失败返回稳定诊断；结果包含三个版本化模型的 Token、Unicode 字符、UTF-8 字节、上下文占比、剩余额度和最大输出。AI 模块共享 Worker 可取消并限制 30 秒，WASM 与编码数据随 PWA 冷启动离线；双语工作台、固定名 JSON、`secret` 零持久化、Chromium、Pixel 7、键盘/axe 和生产离线均通过。生产构建 185 个静态页面；PWA 为 31 条、11,017,618 字节，最大块 2,480,498 字节，保持目标档。下一任务纵向交付 Prompt Diff。

Prompt Diff 已纵向交付：双侧分别限制 1 MiB UTF-8，固定大小写敏感，支持行/词粒度及显式忽略空白、标准化换行；稳定统计覆盖添加、删除、未变项与字符指标，复杂度、空输入、二进制和超限均有明确诊断。差异内容只保留当前页面内存，固定名 JSON 报告只包含版本、汇总、指标与选项。工具复用 Text Diff 纯函数和 AI 模块共享 Worker，不改变既有 Text Diff 公开契约且未增加 PWA 条目；双语工作台、Chromium、Pixel 7、键盘/axe 与双工具生产冷启动离线均通过。生产构建 187 个静态页面；PWA 为 31 条、11,056,019 字节，最大块 2,489,219 字节，保持目标档。下一任务纵向交付 Prompt Variable Template。

Prompt Variable Template 已纵向交付：版本 1 固定 `{{name}}` 语法、1–64 字符 ASCII 标识符、大小写敏感和首次引用顺序，值逐字插入且 `\{{` 产生字面量开分隔符。重复定义、缺失值、非法语法、空字节、256 个定义、4,096 次引用，以及模板、变量数据和渲染结果的 1 MiB UTF-8 上限均有稳定诊断；空值有效，未使用定义只产生页面内警告。双语编辑、可聚焦预览、固定名结果与不含模板/变量名/值/结果的脱敏报告、`secret` 零持久化、Chromium、Pixel 7、键盘/axe 和生产冷启动离线均通过；未新增 Worker 或 PWA 条目。生产构建 189 个静态页面；PWA 为 31 条、11,094,787 字节，最大块 2,502,996 字节，保持目标档。下一任务纵向交付 Structured Output / Tool Calling Definition。

Structured Output / Tool Calling Definition 已纵向交付：版本 1 依据当前 OpenAI Responses API 生成 `text.format` 的 `json_schema` 或扁平 function tool，固定 `strict: true`。静态验证覆盖严格 JSON、1 MiB、名称/描述、根 object 且无根 anyOf、受支持类型/关键字/格式、逐层全字段 required 与 `additionalProperties: false`、数组 items、anyOf、`$defs`/本地 `$ref`、10 层、5,000 属性、枚举和 Schema 字符规模；不调用模型，也不注册或执行工具。双语模式切换、可聚焦定义、固定名 JSON 与不含名称/描述/Schema/定义的脱敏报告、`secret` 零持久化、Chromium、Pixel 7、键盘/axe 和生产冷启动离线均通过；未新增 Worker 或 PWA 条目。生产构建 191 个静态页面；PWA 为 31 条、11,139,944 字节，最大块 2,519,450 字节，保持目标档。下一任务纵向交付 Token Cost Estimator。

Token Cost Estimator 已纵向交付：版本 1 分别接受非缓存输入、缓存读取、缓存写入和输出 Token，缓存写入按普通输入费率的 1.25 倍计算；三类输入合计严格超过 272,000 时全部输入费率乘 2、输出费率乘 1.5。未知模型、负数、小数、不安全整数、空估算、最大输出和上下文超限均有稳定诊断；三模型比较、8 位小数、固定名 JSON/CSV、双语工作台、`secret` 零持久化、Chromium、Pixel 7、键盘/axe 和生产冷启动离线均通过，且不接受 Prompt、不新增 Worker 或 PWA 条目。生产构建 193 个静态页面；PWA 为 31 条、11,181,841 字节，最大块 2,534,358 字节，保持目标档。下一任务执行 AI 开发辅助模块治理。

AI 开发辅助五工具已完成当前范围和模块治理。共享模块契约统一 1 MiB 输入边界、AI Worker URL、30 秒总上限与 Prompt Diff 10 秒上限；治理测试锁定三模型离线目录、Tokenizer/价格、五工具 `secret` 零持久化、双语发现性、关系与报告脱敏。新增 “Output” 精确选择器回归，避免严格定义工具名称与既有输出框产生定位歧义；公开工具行为保持不变。模块 Unit/组件/平台注册 14 文件 164 项、Chromium 5 项、Pixel 7 5 项、键盘/axe 5 项及完整生产 PWA 37 项通过，37 项按移动端条件跳过。生产构建 193 个静态页面；PWA 为 31 条、11,182,677 字节，最大块 2,534,766 字节，全部目标档。现有评分池已清空，下一步需要为蓝图长期缺口形成新的首版范围和产品接受决策。

数据库文本基础以 4.25 分和“假设”证据等级进入实施，模块锁定 Database Connection Inspector、SQL DDL Generator 与方言化 Data→SQL，复用现有 SQL 格式化和表格解析能力。五个方言值固定为 PostgreSQL、MySQL、MariaDB、SQLite 和 SQL Server；三工具均按 `secret` 零持久化在本地处理，不连接数据库或新增服务端能力。

Database Connection Inspector 已纵向交付：版本 1 支持单端点 PostgreSQL URI/libpq、MySQL/MariaDB URI、SQLite 普通路径/`file:` URI 与 SQL Server ADO.NET，统一 512 KiB 严格 UTF-8、稳定有序组件和显式安全诊断。所有值默认隐藏，复制、固定名下载、历史和工作区仅保留键名、结构、计数、诊断与 `[REDACTED]`；JDBC、ODBC/DSN、多主机、故障转移和联网验证明确后置。核心/平台注册 3 文件 116 项、组件 4 项、Chromium、Pixel 7、键盘/axe 和生产冷启动离线通过。生产构建 195 页；PWA 31 条、11,247,082 字节，最大块 2,560,991 字节，全部目标档。下一任务纵向交付 SQL DDL Generator。

SQL DDL Generator 已纵向交付：版本 1 以可视化单表定义支持 256 列、十种通用逻辑类型、显式 `NULL`/`NOT NULL` 与有序复合主键，确定性映射 PostgreSQL、MySQL、MariaDB、SQLite 和 SQL Server。所有表名和列名均按方言引用并转义，保留字可直接使用；标识符长度、大小写不敏感重复、控制字符、decimal 精度/小数位及主键可空冲突均严格拒绝。固定名 SQL、会话历史、安全方言预设、内存工作区输出、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线通过；没有依赖、Worker、服务端能力或新预缓存项。生产构建 197 页；PWA 31 条、11,290,360 字节，最大块 2,577,139 字节，全部目标档。下一任务纵向交付方言化 Data→SQL。

Data→SQL Generator 已纵向交付：版本 1 支持 CSV、TSV 和 JSON，按 PostgreSQL、MySQL、MariaDB、SQLite 与 SQL Server 生成确定性批量 INSERT。CSV/TSV 默认逐字文本，严格模式只识别完整 null、布尔和 JSON 数字；JSON 保留原生标量，拒绝嵌套、混合行、非安全整数和 NUL。共享标识符验证与引用保持 DDL 行为不变，字面量覆盖 Unicode、引号和方言布尔差异；资源限制为 1 MiB 输入、256 列、10,000 行、1,000,000 单元格及 8 MiB SQL。双语文件工作台、固定名下载、`secret` 会话历史、安全预设和内存工作区均通过；复用 Tabular Worker 并将其纳入冷启动预缓存。相关 Unit 6 文件 157 项、组件 3 文件 9 项、Chromium 全路由/主流程/键盘 axe、Pixel 7、生产构建和冷启动离线通过。生产构建 199 页；PWA 32 条、12,312,065 字节，最大块 2,587,609 字节，全部目标档。下一任务执行数据库文本基础模块治理。

数据库文本基础三工具已完成当前范围和模块治理。共享五方言集合、名称、标识符验证与引用成为单一真源；连接串检查器补齐模块互相关联，Data→SQL 注册表移除未暴露的进度/取消声明，并恢复 `secret` 会话内安全预设与内存草稿。模块契约锁定三工具本地执行、无服务器保留、会话历史、工作区端口、资源上限、双语发现性及 Tabular Worker 冷启动位置；PWA 浏览器测试改为读取 `config/pwa-budget.json` 唯一门槛。模块 Unit/平台注册 8 文件 177 项、组件 4 文件 13 项、Chromium 6 项、Pixel 7 三项及完整生产 PWA 40 项通过，40 项按移动端条件跳过。生产构建 199 页；PWA 32 条、12,311,924 字节，最大块 2,587,464 字节，全部目标档。下一任务重新评分剩余本地候选。

候选复评锁定本地栅格图片基础四工具后，Image Resizer 已纵向交付。版本 1 以 Magic 内容识别接受 PNG、JPEG 和 WebP，在可取消、30 秒上限的共享 Worker 内按精确尺寸或等比边界缩放，并输出源格式、PNG、JPEG 或 WebP；JPEG 先用白色合成透明像素。25 MiB 输入/输出、40 MP、8,192 最大边、质量、解码和格式回退均有稳定诊断；固定名输出不保留源文件名或元数据。双语预览工作台、`secret` 无草稿/预设/历史/端口、95 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 201 页；PWA 33 条、12,353,738 字节，最大块 2,596,896 字节，全部目标档。下一任务纵向交付 Image Compressor。

Image Compressor 已纵向交付：版本 1 保持 PNG/JPEG/WebP 源尺寸与源格式，JPEG/WebP 接受 1–100 质量，PNG 使用浏览器原生无损重新编码并明确不保证体积下降；结果稳定报告输入/输出字节、带符号变化量和百分比。工具复用内容识别、资源上限、画布运行时和同一图片 Worker，固定名输出且不保留源名称或元数据。双语预览、`secret` 零持久化、96 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 203 页；PWA 33 条、12,380,674 字节，最大块 2,604,542 字节，全部目标档。下一任务纵向交付 Image Format Converter。

Image Format Converter 已纵向交付：版本 1 保持源像素尺寸，在 PNG、JPEG 和 WebP 之间显式转换并拒绝同格式无效操作；JPEG/WebP 接受 1–100 质量，透明内容转 JPEG 先以白色合成。工具复用同一内容识别、资源上限、画布运行时和图片 Worker，固定名输出且不保留源名称或元数据。双语预览、`secret` 零持久化、97 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 205 页；PWA 33 条、12,406,967 字节，最大块 2,611,757 字节，全部目标档。下一任务纵向交付 Image Crop & Rotate。

Image Crop & Rotate 已纵向交付：版本 1 接受应用图片方向后的整数像素裁剪框，严格要求完全位于源图片内；先裁剪，再顺时针旋转 0°/90°/180°/270°，并支持源格式、PNG、JPEG、WebP 输出和质量。工具复用同一内容识别、资源上限、解码与图片 Worker，固定名输出且不保留源名称或元数据。双语预览、`secret` 零持久化、98 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过；真实 4×3 裁剪旋转输出为可解码 3×4 PNG。生产构建 207 页；PWA 33 条、12,437,537 字节，最大块 2,620,310 字节，全部目标档。下一任务执行本地栅格图片基础模块治理。

本地栅格图片基础四工具已完成当前范围和模块治理。四页面重复的 Blob URL 生命周期与固定名下载提升为共享辅助函数，新增模块契约锁定三格式、25 MiB 输入/输出、40 MP、8,192 最大边、30 秒、单 Worker、互相关联及 `secret` 零持久化；内容识别、解码、画布结果和公开诊断保持不变。模块 Unit/平台注册 9 文件 169 项、组件 5 文件 15 项、Chromium 4 项、Pixel 7 四项、键盘/axe 四项及完整生产 PWA 44 项通过，44 项按移动端条件跳过。生产构建 207 页；PWA 33 条、12,436,573 字节，最大块 2,619,828 字节，全部目标档。下一任务重新评分剩余本地候选。

候选复评以 4.40 分锁定 Web 应用资产基础三工具后，Web App Manifest Generator 已纵向交付。版本 1 生成稳定有序 JSON，约束根相对同源 `id`、`start_url`、以斜杠结尾且包含启动路径的 `scope`，支持受控显示、方向、文字方向、语言和六位不透明 HEX；可选声明固定 192/512 any 与 512 maskable PNG。双语表单、字段诊断、固定名 `manifest.webmanifest`、复制、显式历史、安全预设、文本工作区、99 工具全路由、Chromium、Pixel 7、键盘/axe、无外部请求和生产冷启动离线均通过。相关 Vitest 5 文件 146 项通过；生产构建 209 页，PWA 33 条、12,479,812 字节，最大块 2,635,354 字节，全部目标档。下一任务纵向交付 Favicon Package Generator。

Favicon Package Generator 已纵向交付：版本 1 复用三格式 Magic 识别、解码、40 MP/8,192 边界和共享图片 Worker，将源图等比居中到透明正方形画布；固定输出含 16/32/48 PNG 压缩帧的 `favicon.ico`、16/32 PNG 与 180 Apple Touch PNG，并以 `favicon-package.zip` 下载。ICO 目录偏移、ZIP 文件清单、PNG 签名与真实 180×180 透明边距均有浏览器证据；工具为 `secret` 零持久化，无草稿、预设、历史或工作区端口。相关 Vitest 5 文件 134 项、100 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。共享 Worker 为 28,903 字节；生产构建 211 页，PWA 33 条、12,515,965 字节，最大块 2,641,987 字节，全部目标档。下一任务纵向交付 PWA Icon Package Generator。

PWA Icon Package Generator 已纵向交付：版本 1 固定输出透明等比居中的 `icon-192.png`/`icon-512.png` 与带六位不透明 HEX 背景的 `icon-maskable-512.png`。Maskable 中心安全圆直径取 512 的 80% 四舍五入为 410px，完整图形限制在其 289px 内接正方形中；预览叠加安全圆。真实 ZIP、三 PNG 签名/尺寸、any 透明角、maskable 背景角与中心图形像素均通过；工具为 `secret` 零持久化，无草稿、预设、历史或工作区端口。相关 Vitest 10 文件 183 项、101 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。共享 Worker 为 31,660 字节；生产构建 213 页，PWA 33 条、12,545,723 字节，最大块 2,649,819 字节，全部目标档。下一任务执行 Web 应用资产基础模块治理。

Web 应用资产基础三工具已完成当前范围和模块治理。Manifest 标准图标声明与 PWA 包固定文件清单成为单一共享契约；两图片包共用确定性 ZIP、Blob 字节读取和隔离归档 Blob 辅助逻辑，公开文件名、图像像素、错误与 UI 行为不变。模块核心/组件/平台注册 10 文件 169 项、Chromium 3 项、Pixel 7 三项、键盘/axe 三项及完整生产 PWA 47 项通过，47 项按项目条件跳过。生产构建 213 页；共享图片 Worker 31,880 字节；PWA 33 条、12,545,985 字节，最大块 2,649,840 字节，全部目标档。下一任务重新评分剩余本地候选。

候选复评以 4.30 分锁定本地 PDF 页面基础：模块依次交付 PDF Merger、PDF Page Extractor 与 PDF Page Organizer，共享 `pdf-lib@1.17.1`、严格 PDF 头部、页序/范围、单 Worker 和资源诊断。三工具均按 `secret` 零持久化；单文件 25 MiB、合并总计 75 MiB、最多 20 文件/2,000 页、100 MiB 输出与 60 秒上限。渲染预览、OCR、压缩、密码、表单编辑、水印和签名保真后置。PWA 以 33 条、12,545,985 字节为基线，模块预留最多 1 条和 1 MiB。

PDF Merger 已纵向交付：版本 1 按用户列表顺序合并 2–20 个 PDF，严格检查 `%PDF-`、单/总文件资源、非空页数、加密/损坏结构、2,000 页与 100 MiB 输出上限；新文档不会声称保留数字签名。双语排序列表、固定名 `merged.pdf`、取消、`secret` 零持久化、102 工具全路由、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过；真实输出页面顺序与尺寸已由 `pdf-lib` 回读验证。生产构建 215 页；PDF Worker 438,068 字节；PWA 34 条、13,009,750 字节，最大块 2,657,372 字节，全部目标档。下一任务纵向交付 PDF Page Extractor。

PDF Page Extractor 已纵向交付：版本 1 接受英文逗号分隔的单页与范围，保留声明顺序、降序范围和重复页，严格拒绝空 token、非正整数、越界与展开后超过 2,000 页。工具复用严格 PDF 输入、`pdf-lib` 与同一 Worker，固定输出 `extracted-pages.pdf` 并报告源页数、输出页数和实际页序；共享 PDF 下载辅助逻辑不改变 Merger 行为。核心/组件/平台注册 7 文件 146 项、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过；真实回读确认 `5-3,1,1` 产生 `5,4,3,1,1` 的页面尺寸顺序。生产构建 217 页；PDF Worker 441,237 字节；PWA 34 条、13,038,957 字节，最大块 2,664,913 字节，全部目标档。下一任务纵向交付 PDF Page Organizer。

PDF Page Organizer 已纵向交付：版本 1 以英文逗号分隔单页或范围，并可追加 `@90`、`@180`、`@270`；声明顺序决定输出，省略即删除，重复即复制，升降序范围均可逐段旋转。工具复用严格 PDF 输入、`pdf-lib` 与同一 Worker，固定输出 `organized-pages.pdf`，报告每个输出页的源页、旋转增量和合成后的最终旋转；空 token、非法角度、越界和展开后超过 2,000 页均返回稳定字段错误。核心/组件/平台注册 5 文件 143 项、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过；真实回读确认 `3@90,1-2@180,1` 的页序、尺寸和已有旋转叠加。生产构建 219 页；PDF Worker 444,656 字节；PWA 34 条、13,068,350 字节，最大块 2,672,395 字节，全部目标档。下一任务执行 PDF 页面基础模块治理。

本地 PDF 页面基础模块治理已完成：三条核心路径的 PDF 头部检测、错误结果、Blob 输出和确定性元数据已收敛为共享内部实现，新增模块契约锁定三工具互相关联、`secret`/`retention: none`、无历史与工作区端口、统一资源上限和 `/workers/pdf-pages.worker.js` 单资源边界。三工具 Chromium/Pixel 7 共 6 项、键盘/axe 3 项、网络/存储哨兵、生产构建与完整 PWA 均通过；完整生产 PWA 为 50 项通过、50 项按项目跳过，覆盖 104 工具双语冷启动离线和 9 个 Worker 资源。治理后 PDF Worker 443,805 字节；PWA 34 条、13,067,499 字节，最大块 2,672,395 字节，全部目标档。下一任务复评内部本地候选。

候选复评以 3.95 分锁定项目配置生成基础：模块依次交付 Gitignore、EditorConfig、Prettier 与 ESLint Config Generator，共享版本化文本制品、64 KiB 输入、500 条规则、512 字节单行和 256 KiB 输出上限。四工具为 `normal` 本地处理，历史需用户启用，安全预设排除文本，工作区仅做内存文本传递；不新增依赖、Worker、网络或服务端能力。远程模板、目录扫描、依赖检测、插件下载、执行配置、迁移和完整框架矩阵后置。PWA 以 34 条、13,067,499 字节为基线，模块预留 0 条和 512 KiB。下一任务纵向交付 Gitignore Generator。

Gitignore Generator 已纵向交付：版本 1 固定 Node、Python、Java、Go、Rust、macOS、Windows、JetBrains 与 VS Code 九类内置模板，按规范模板顺序合并并对模板及逐字自定义规则去重；可选分区注释，严格限制 64 KiB、500 行、512 字节单行和 256 KiB 输出。双语示例、重置、复制、显式历史、排除自定义文本的安全预设、内存工作区、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。核心与下载锚点固定 `.gitignore`；Chromium 会净化隐藏文件名前导点为 `gitignore`，UI 已明确重命名提示。生产构建 221 页；PWA 34 条、13,099,255 字节，最大块 2,682,514 字节，全部目标档且未增加条目。下一任务纵向交付 EditorConfig Generator。

EditorConfig Generator 已纵向交付：版本 1 以固定键序生成 root、五类字符集、三类换行符、末尾换行、尾随空白、Tab/空格和 2/4/8 缩进宽度，并按规范顺序去重输出 Markdown、Makefile、YAML、JSON、Python 与 Go 六类覆盖段。双语示例、重置、复制、显式历史、完整结构化安全预设、内存文本输出、Chromium、Pixel 7、键盘/axe、网络哨兵和生产冷启动离线均通过；核心及下载锚点固定 `.editorconfig`，UI 提示浏览器可能净化前导点。生产构建 223 页；PWA 34 条、13,133,382 字节，最大块 2,692,963 字节，全部目标档且未增加条目。下一任务纵向交付 Prettier Config Generator。

Prettier Config Generator 已纵向交付：版本 1 以同一稳定选项模型生成固定名 `.prettierrc.json` 或 `prettier.config.mjs`，支持打印宽度、缩进、分号、引号、尾随逗号、括号、箭头参数和换行符，并按固定顺序去重输出 Markdown、JSON/JSONC 与 YAML overrides。双语示例、重置、复制、下载、显式历史、完整结构化安全预设、内存文本输出、Chromium、Pixel 7、键盘/axe、网络哨兵和生产冷启动离线均通过；不扫描依赖、不下载插件、不执行格式化。生产构建 225 页；PWA 34 条、13,164,989 字节，最大块 2,702,151 字节，全部目标档且未增加条目。下一任务纵向交付 ESLint Config Generator。

ESLint Config Generator 已纵向交付：版本 1 生成固定名 `eslint.config.mjs`，按确定性顺序组合 JavaScript/TypeScript、Browser/Node、React automatic/classic JSX runtime、依赖/构建/覆盖率/生成文件忽略组及 recommended/strict 策略；同时返回所需包名和 pnpm 安装提示，但不扫描、下载、执行 lint 或加载生成配置。双语示例、重置、复制、下载、显式历史、完整结构化安全预设、内存文本输出、Chromium、Pixel 7、键盘/axe、无 POST 与生产冷启动离线均通过。生产构建 227 页；PWA 34 条、13,199,356 字节，最大块 2,712,646 字节，全部目标档且模块仅增加 131,857 字节。下一任务执行项目配置四工具模块治理。

项目配置生成基础模块治理已完成：四核心的字段错误、UTF-8 输出字节计量和 256 KiB 上限收敛到共享内部实现，新增模块契约锁定四工具资源上限、`normal` 本地零保留、显式历史、输出端口及互相关联，生成文本、错误、文件名与 UI 行为不变。核心/组件/平台注册 12 文件 179 项、Chromium/Pixel 7 共 8 项、键盘/axe 4 项、网络与存储哨兵、生产构建及完整 PWA 通过；完整 PWA 为 54 项通过、54 项按移动策略跳过，覆盖 108 工具双语离线壳和全部 Worker。治理后 PWA 34 条、13,201,008 字节，最大块 2,713,472 字节，模块最终增加 133,509 字节且无新增条目。下一任务复评剩余本地候选。

候选复评以 4.40 分锁定 PDF 文档隐私与发布基础：模块依次交付 PDF Metadata Inspector、PDF Metadata Remover 与 PDF Text Watermark，复用 `pdf-lib@1.17.1`、严格 PDF 输入、单 Worker、25 MiB、2,000 页、100 MiB 输出和 60 秒上限。三工具均为 `secret` 零持久化；Info/XMP 清除不宣称法证级脱敏，水印首版固定可打印 ASCII、Helvetica、全部页面和受控样式。Unicode/自定义字体、图片/平铺水印、页面范围、预览、密码及签名保真后置。PWA 以 34 条、13,201,008 字节为基线，模块预留 0 条和 256 KiB。下一任务纵向交付 PDF Metadata Inspector。

PDF Metadata Inspector 已纵向交付：版本 1 只读回报标题、作者、主题、关键词、Creator、Producer、创建/修改日期、页数及目录 XMP 存在性，严格拒绝空文件、伪 PDF、25 MiB/2,000 页上限、加密或损坏结构。双语展示、复制、固定名 `pdf-metadata-report.json` 下载、取消、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过；真实 PDF 回读确认字段和 ISO 日期。生产构建 229 页；PDF Worker 445,654 字节；PWA 34 条、13,228,323 字节，最大块 2,720,540 字节，保持目标档。下一任务纵向交付 PDF Metadata Remover。

PDF Metadata Remover 已纵向交付：版本 1 从真实 PDF 删除 trailer Info 与目录 XMP 的引用及其间接对象，固定输出 `metadata-cleared.pdf`；回读确认标准 Info 字段为空、目录 XMP 不存在且测试私有标记未残留于输出字节。双语、取消、清空、下载、`secret` 零持久化、无历史/预设/工作区端口、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。产品明确写入会使签名失效，且不检查页面内容、附件、表单、批注或任意私有对象，不宣称法证级脱敏。生产构建 231 页；PDF Worker 447,299 字节；PWA 34 条、13,253,197 字节，最大块 2,726,610 字节，保持目标档。下一任务纵向交付 PDF Text Watermark。

PDF Text Watermark 已纵向交付：版本 1 使用 Helvetica 在真实 PDF 全部页面居中写入相同文字，只接受 1–120 个可打印 ASCII 字符、24/48/72/96 pt、10/20/30/50% 不透明度、六位 HEX 与 -45/0/45 度，固定输出 `watermarked.pdf`。真实回读确认每页内容流、字体及透明度资源和页数；双语、重置、取消、下载、`secret` 零持久化、无历史/预设/工作区端口、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 233 页；PDF Worker 449,945 字节；PWA 34 条、13,283,579 字节，最大块 2,734,977 字节，模块累计增加 82,571 字节并保持目标档。下一任务执行 PDF 文档隐私与发布基础三工具模块治理。

PDF 文档隐私与发布基础模块治理已完成：三核心的单文件大小/头部读取及二进制输出检查收敛为共享内部实现，新增模块契约锁定资源、单 Worker、互相关联、`secret` 零持久化和无历史/工作区端口，公共错误、输出与 UI 行为不变。三工具 Chromium/Pixel 7 共 6 项、键盘/axe 3 项、网络/存储哨兵、生产构建和完整 PWA 均通过；完整生产 PWA 为 57 项通过、57 项按移动策略跳过，覆盖 111 工具双语离线壳和全部 Worker。治理后 PDF Worker 449,490 字节；PWA 34 条、13,283,124 字节，最大块 2,734,977 字节；模块最终增加 82,116 字节且无新增条目。下一任务复评剩余成熟本地候选。

敏感数据扫描与脱敏基础三工具已完成当前范围和模块治理。两个 Scanner 的严格 UTF-8 导入、错误、结果列表、复制和下载提升为共享工作台；三工具统一输入校验，九类占位符和工具清单形成受测模块契约，注册关系改为模块内互相关联，公开检测、报告、输出和 UI 行为不变。核心/组件/平台注册 9 文件 168 项、桌面与 Pixel 7 主流程 6 项、Chromium 键盘/axe 3 项及完整生产 PWA 60 项通过，60 项按移动策略跳过。生产构建 239 页；PWA 34 条、13,369,472 字节，最大块 2,761,012 字节，模块最终增加 86,348 字节且无新增条目或 Worker。下一任务复评剩余成熟本地候选。

敏感数据模块退出候选池后，Git 工作流文本辅助以 4.00 分高于 SVG 安全查看与转换 3.55、多制式条码 3.05，成为最高成熟本地候选。模块依次交付 Conventional Commit Validator、Commit Message Builder 与 Git Command Builder，共享版本 1 文本制品、稳定字段诊断、64 KiB UTF-8、1,000 行、单行 512 字节和 128 KiB 输出上限。三工具按 `normal` 本地处理，显式历史可用，安全预设排除全部用户文本，工作区只传内存文本；不读取仓库、不调用 Git、不执行命令、不连接远端。命令首版只覆盖新建分支、暂存并提交、从远端基线更新与发布分支，禁止 destructive/force 命令。PWA 以 34 条、13,369,472 字节为基线，预留 0 条和 256 KiB。下一任务纵向交付 Conventional Commit Validator。

Conventional Commit Validator 已纵向交付：版本 1 解析 `<type>[scope][!]: description`、正文和最终 footer 块，锁定 11 个内置类型、ASCII 小写 scope、BREAKING CHANGE、100 项 footer、64 KiB/1,000 行/单行 512 字节和 128 KiB 报告上限。不合规消息返回可查看的稳定错误/警告而非工具失败；非文本、空输入、NUL 与资源超限严格拒绝。双语工作台、固定名 `conventional-commit-report.json`、显式历史、排除消息文本的安全预设、内存工作区、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 241 页；PWA 34 条、13,407,182 字节，最大块 2,773,982 字节，保持目标档。下一任务纵向交付 Commit Message Builder。

Commit Message Builder 已纵向交付：内置类型、scope、description、正文、breaking 说明和最多 100 项 Footer 均由结构化字段生成，并经共享 Validator 做零警告与语义一致性自校验；NUL、重复/非法 Footer、歧义正文和全部资源边界失败关闭。核心、组件、Chromium、Pixel 7、键盘/axe、显式历史、无用户文本安全预设、工作区与生产冷启动离线均通过。生产构建 243 页；PWA 34 条、13,450,475 字节，最大块 2,789,467 字节并保持目标档。下一任务纵向交付 Git Command Builder。

Git Command Builder 已纵向交付：四类固定 POSIX Git 工作流覆盖新建分支、literal 路径暂存并提交、fetch 后 rebase 和非强制发布分支；严格 ref/remote/pathspec/Conventional Commit 校验与 POSIX 单引号转义确保不生成 reset、clean、force、凭据或内嵌远端 URL。核心、组件、Chromium、Pixel 7、键盘/axe、显式历史、无用户文本安全预设、工作区与生产冷启动离线均通过。生产构建 245 页；PWA 34 条、13,492,481 字节，最大块 2,805,151 字节并保持目标档。下一任务执行 Git 工作流文本辅助模块治理。

Git 工作流文本辅助模块治理已完成：三核心的 UTF-8/NUL/单行限制、输入计量与通用失败构造收敛为共享内部实现，新增模块契约锁定目录、工作流、资源、固定文件名、构建器互操作、`normal` 零留存、文本端口和三工具互相关联，公共错误、产物与 UI 行为不变。模块核心/组件/平台注册 10 文件 209 项、桌面与 Pixel 7 主流程 6 项、键盘/axe 3 项、生产构建与完整 PWA 均通过；完整生产 PWA 为 63 项通过、63 项按移动策略跳过。PWA 34 条、13,493,229 字节，最大块 2,805,507 字节；模块最终增加 123,757 字节且无新增条目或 Worker。下一任务复评剩余成熟本地候选。

Git 工作流模块退出候选池后，SVG 安全查看与转换以 3.85 分高于归档创建/解包 3.45 和多制式条码 3.05，成为最高成熟本地候选。模块依次交付 SVG Sanitizer & Viewer、SVG Formatter & Minifier 与 SVG Converter；共享严格 allowlist 和版本 1 净化制品，所有预览与转换只消费净化结果。输入限制 2 MiB、50,000 节点、200,000 属性、深度 256，文本输出 4 MiB，PNG 沿用 8,192 最大边、40 MP、25 MiB 和 30 秒上限。三工具为 `secret` 零持久化，无历史/预设/工作区端口；复用现有 XML 依赖和图片 Worker，不新增依赖、网络、服务端或 Worker 条目。PWA 以 34 条、13,493,229 字节为基线，预留 0 条和 512 KiB。下一任务纵向交付 SVG Sanitizer & Viewer。

SVG Sanitizer & Viewer 已纵向交付：严格 XML 入口重新构建受控 SVG，移除活动、外部、data、CSS、动画、滤镜、未知内容、重复 ID 和悬空引用；无源值诊断与固定 SVG/JSON 制品不泄露元素名、属性名、原值、文本节点或 URL。双语导入、只消费净化制品的安全预览、复制/下载、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 247 页、118 个工具；PWA 34 条、13,702,040 字节，模块累计增加 208,811 字节并保持目标档。下一任务纵向交付 SVG Formatter & Minifier。

SVG Formatter & Minifier 已纵向交付：两种模式都先调用共享净化核心；pretty 只缩进元素型分支，minified 只删除元素间空白，文本、title、desc 和 tspan 分支逐字保留。确定性属性顺序、XML 转义、固定 `formatted.svg`/`minified.svg`、双语导入、模式切换、复制/下载、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 249 页、119 个工具；PWA 34 条、13,735,648 字节，模块累计增加 242,419 字节并保持目标档。下一任务纵向交付 SVG Converter。

SVG Converter 已纵向交付：Data URI 使用净化 SVG 的 UTF-8 Base64 并固定文本文件；PNG 计划覆盖受控宽高，主线程仅把净化制品解码为 transferable `ImageBitmap`，现有图片 Worker 负责 25 MiB/30 秒内的 PNG 编码。真实 320×240 PNG 回读、双语预览、复制/下载、取消、`secret` 零持久化、Chromium、Pixel 7、键盘/axe、网络/存储哨兵和生产冷启动离线均通过。生产构建 251 页、120 个工具；图片 Worker 33,057 字节；PWA 34 条、13,771,814 字节，模块累计增加 278,585 字节并保持目标档。下一任务执行 SVG 安全查看与转换模块治理。

SVG 安全查看与转换模块治理已完成：Formatter 与 Converter 共享可信净化 SVG 的 XML 解析入口，PNG Worker 在非法尺寸失败前释放位图；新增模块契约锁定净化资源、PNG 资源、固定制品、单 Worker、`secret` 零持久化、无历史/工作区端口和三工具互相关联，公共行为不变。定向 10 文件 176 项、桌面/Pixel 7 主流程 6 项、键盘/axe 3 项、网络/存储哨兵、生产构建和完整 PWA 均通过；完整生产 PWA 为 66 项通过、66 项按移动策略跳过，覆盖 120 工具双语离线壳和全部 Worker。治理后 PWA 34 条、13,772,029 字节，最大块 2,927,624 字节；模块最终增加 278,800 字节且无新增条目或 Worker。下一任务复评剩余成熟本地候选。

剩余候选复评以 4.25 分锁定本地归档工作流，高于扩展结构化二维码 3.85 和多制式条码 3.05。模块由既有 Archive Inspector、新增 Archive Creator 与 Archive Entry Extractor 组成，复用 `fflate`、归档结构检查和文件检查 Worker；Creator 支持确定性 ZIP/TAR/TAR.GZ，Extractor 支持 ZIP/TAR/Gzip/TAR.GZ 单个普通文件的安全选择性提取。三工具均为 `secret` 零持久化，无工作区端口；路径穿越、链接、加密、ZIP64、多磁盘、递归/批量解包和源文件名下载不进入首版。PWA 以 34 条、13,772,029 字节为基线，预留 0 条和 512 KiB。下一任务纵向交付 Archive Creator。

Archive Creator 已纵向交付：严格相对路径、去重、1–100 文件和 25/100/100 MiB 资源边界后，按路径排序并使用固定时间、权限和所有者元数据创建 ZIP、USTAR TAR 或 TAR.GZ，固定输出 `archive.zip`、`archive.tar` 或 `archive.tar.gz`。核心/组件/平台注册 5 文件 160 项、桌面/Pixel 7 主流程、键盘/axe、网络/存储哨兵、真实 ZIP 解包回读和生产冷启动离线均通过。生产构建 253 页、121 个工具；文件检查 Worker 81,124 字节；PWA 34 条、13,813,679 字节，模块累计增加 41,650 字节并保持目标档。下一任务纵向交付 Archive Entry Extractor。

Archive Entry Extractor 已纵向交付：版本 1 以两阶段 Worker 列举并按稳定索引选择 ZIP、TAR、Gzip 或 TAR.GZ 中的一个普通文件，严格校验 ZIP 目录与本地头、CRC/长度、TAR 校验和、Gzip CRC/ISIZE、规范化安全路径、重复条目和全部声明/实际资源边界；加密、ZIP64、多磁盘、链接、设备、稀疏与扩展归档失败关闭。固定输出 `extracted-entry.bin`，双语工作台、取消、`secret` 零持久化、无源文件名下载、桌面/Pixel 7、键盘/axe、网络/存储哨兵、真实字节回读和生产冷启动离线均通过。相关核心、组件、平台及 Worker 路由 8 文件 139 项；生产构建 255 页、122 个工具；文件检查 Worker 92,559 字节；PWA 34 条、13,854,484 字节，模块累计增加 82,455 字节并保持目标档。下一任务执行本地归档工作流三工具模块治理。

本地归档工作流模块治理已完成：三工具统一文件检查 Worker URL 真源，Creator/Extractor 共用二进制下载辅助；新增模块契约锁定检查、创建与提取的资源、时限、固定制品、`secret` 零持久化、无工作区端口和互相关联，并真实串联 ZIP、TAR、TAR.GZ 的创建、识别、列举与标记字节回读，公开错误、制品和 UI 行为不变。相关 10 文件 148 项、桌面与 Pixel 7 主流程 9 项、键盘/axe、网络/存储哨兵、生产构建和完整 PWA 均通过；完整生产 PWA 为 68 项通过、68 项按移动策略跳过，覆盖 122 工具双语离线壳和全部 Worker。文件检查 Worker 92,607 字节；PWA 34 条、13,854,830 字节，最大块 2,945,361 字节；模块最终增加 82,801 字节且无新增条目。下一任务复评剩余成熟本地候选。

归档模块退出候选池后，通信与位置二维码以 3.85 分高于多制式条码 3.05，成为最高成熟本地候选。模块依次交付 Email QR Generator、Phone QR Generator 与 Geo QR Generator，复用现有 `qrcode`、外观、SVG/PNG、历史和工作区契约；三工具均为 `personal`、`retention: none`，安全预设只保留外观。首版分别锁定单收件人 `mailto:`、规范化全局 E.164 `tel:` 和有限坐标/可选标签 `geo:` URI；多收件人/附件、分机/短码、地理编码/路线和联网地图后置。不新增依赖、Worker、网络或服务端能力；PWA 以 34 条、13,854,830 字节为基线，预留 0 条和 384 KiB。下一任务纵向交付 Email QR Generator。

Email QR Generator 已纵向交付：版本 1 以单个收件人、可选主题和正文生成固定参数顺序的确定性 `mailto:` URI，严格限制收件人 254、主题 256、正文 2,048 UTF-8 字节，并拒绝控制字符、换行注入、非法邮箱和 QR 版本 40 容量溢出。双语工作台、固定 SVG/PNG、`personal` 显式历史与恢复、只含外观的安全预设、收件人输入与 URI 输出工作区、桌面/Pixel 7、键盘/axe、网络哨兵和生产冷启动离线均通过。相关 7 文件 146 项；生产构建 257 页、123 个工具；PWA 34 条、13,893,504 字节，最大块 2,958,323 字节，模块累计增加 38,674 字节并保持目标档。下一任务纵向交付 Phone QR Generator。

Phone QR Generator 已纵向交付：版本 1 接受以 `+` 开头并含空格、连字符、点或圆括号分隔的全局号码，严格规范化为 8–15 位 E.164 数字并生成确定性 `tel:+digits`，字母、控制字符、多个加号、国际接入前缀、分机、短码和服务码失败关闭。双语工作台、固定 SVG/PNG、`personal` 显式历史与规范号码恢复、只含外观的安全预设、号码输入与 tel URI 输出工作区、桌面/Pixel 7、键盘/axe、网络哨兵和生产冷启动离线均通过。相关 7 文件 153 项；生产构建 259 页、124 个工具；PWA 34 条、13,929,748 字节，最大块 2,970,130 字节，模块累计增加 74,918 字节并保持目标档。下一任务纵向交付 Geo QR Generator。

Geo QR Generator 已纵向交付：版本 1 对严格十进制经纬度执行六位小数与 `-90..90`/`-180..180` 范围校验，规范化负零和多余尾零；可选位置标签限制 128 UTF-8 字节并拒绝控制字符，无标签生成基础 `geo:` URI，有标签生成固定百分号编码的兼容查询。双语工作台、固定 SVG/PNG、`personal` 显式历史与规范坐标恢复、只含外观的安全预设、纬度输入与 geo URI 输出工作区、桌面/Pixel 7、键盘/axe、网络哨兵和生产冷启动离线均通过。相关 7 文件 160 项；生产构建 261 页、125 个工具；PWA 34 条、13,970,669 字节，最大块 2,984,215 字节，模块累计增加 115,839 字节并保持目标档。下一任务执行通信与位置二维码三工具模块治理。

通信与位置二维码模块治理已完成：Email、Phone 与 Geo 统一控制字符检测、外观预设验证、SVG 预览 URL 生命周期和 SVG/PNG 下载实现，新增互操作契约锁定三类 URI、共同渲染、互相关联、`personal` 零留存、显式历史和工作区端口；默认网络/存储哨兵证明内容不上传且未启用时不落盘，Contact 的 Phone/Email 选择器同步消除新侧栏条目造成的歧义，公共输入、错误、制品和 UI 行为不变。相关 13 文件 210 项、桌面与 Pixel 7 主流程 11 项、键盘/axe、生产构建和完整 PWA 均通过；完整生产 PWA 为 71 项通过、71 项按移动策略跳过，覆盖 125 工具双语离线壳和全部 Worker。PWA 34 条、13,969,173 字节，最大块 2,983,467 字节；共享整理减少 1,496 字节，模块最终增加 114,343 字节且无新增条目或 Worker。下一任务复评剩余成熟本地候选。

候选复评以 3.55 分锁定多制式本地条码：官方 `@bwip-js/generic@4.11.2` 为零依赖纯 JavaScript，支持具名编码器 tree-shaking 与 SVG 绘制，解除此前编码核心和兼容矩阵不成熟的阻塞。模块依次交付 Linear Barcode Generator（Code 128/39）、Retail Barcode Generator（EAN-13/8、UPC-A）与 Matrix Barcode Generator（Data Matrix/PDF417），共享版本 1 外观、制品、Worker 协议和稳定错误。三工具为 `secret` 零留存，禁用历史、草稿和预设，工作区仅做内存文本传递；扫描识别、摄像头、GS1、UPC-E、任意选项、批量标签和打印版式后置。输入总上限 2 KiB，输出 SVG 2 MiB、PNG 8 MiB、最长边 4,096、执行 30 秒；PWA 以 34 条、13,969,173 字节为基线，预留最多 1 条和 1.5 MiB。下一任务纵向交付 Linear Barcode Generator。

Linear Barcode Generator 已纵向交付：版本 1 使用具名 Code 128/39 编码器，只接受 1–128 字节可打印 ASCII，Code 39 进一步限制大写字母、数字、空格和标准符号集；外观限制 scale 1–6、padding 0–32、不同六位颜色及可选人类可读文本，Worker 验证内部 SVG 安全、2 MiB 输出和 4,096 像素边界。双语工作台、取消、固定 `linear-barcode.svg/.png`、`secret` 零持久化、内存文本工作区、桌面/Pixel 7、键盘/axe、网络/存储哨兵及生产冷启动离线均通过。相关核心/组件/平台注册 6 文件 172 项；生产构建 263 页、126 个工具；条码 Worker 130,332 字节；PWA 35 条、14,132,363 字节，最大块 2,993,554 字节，新增 1 条、163,190 字节并保持目标档。下一任务纵向交付 Retail Barcode Generator。

Retail Barcode Generator 已纵向交付：版本 1 支持 EAN-13、EAN-8 与 UPC-A，只接受严格 ASCII 数字和对应固定长度；缺失校验位按标准模 10 权重确定性计算，显式校验位必须正确，输入不会被修剪或删除分隔符，结果回报完整数字和校验位来源。双语工作台、取消、固定 `retail-barcode.svg/.png`、`secret` 零持久化、内存工作区、桌面/Pixel 7、键盘/axe、网络/存储哨兵与生产冷启动离线均通过。相关 9 文件 195 项；生产构建 265 页、127 个工具；共享条码 Worker 152,593 字节；PWA 35 条、14,189,055 字节，最大块 3,004,375 字节，本工具增加 56,692 字节且保持目标档。下一任务纵向交付 Matrix Barcode Generator。

发布旁线继续回填远端 CI、分支保护、人工无障碍、隐私、离线和 5–8 名目标开发者试用证据；只有全部通过才记录 `Go：可进入公开发布准备` 并提升产品状态。

### 明确后置

General 多签名生成、远程 JWKS、JWE 解密、证书链、系统信任、根/中间 CA、CSR 签发、Ed25519、加密私钥、RSA/ECC 加解密和泄露查询继续按各自安全边界后置。数据库 JDBC、ODBC/DSN、云厂商 URL、多主机/故障转移、服务发现、联网验证和完整驱动词典继续后置。Web 资产的快捷方式、截图、服务 Worker、远程抓取、商店发布、SVG/动图和任意尺寸批处理继续后置。发布与试用证据不阻塞内部功能开发，但仍是公开发布和产品状态提升的必要门槛。

## 维护规则

1. 工具内部开发阶段不单独更新状态文档；完整工具交付或真实中断时更新[当前开发交接](active-development.md)，不得把过程日志累积到本文档。
2. 只有里程碑状态、质量基线、活跃风险或近期路线实质变化时才更新本文档。
3. 详细完成证据和更新记录追加到[开发历史归档](development-history.md)，不在本文重复叙述。
4. 只记录已有实现和测试证据；本地通过不得表述为公开发布或用户验证。
5. 只有已存在且有验证证据的提交才能作为进度基准，不预填未来提交哈希。

当前工具交付规则、未提交工作树范围和下一任务入口只维护在[当前开发交接](active-development.md)。本文件不复制活动任务计划，也不保存命令原始输出。
