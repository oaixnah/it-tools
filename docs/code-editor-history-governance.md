# CodeMirror 会话编辑历史治理矩阵

> 本页说明审计口径；可执行事实以 `src/lib/tools/text/editor-history-governance.ts` 为准。工具注册表仍是 slug 与隐私等级的产品事实来源。

## 统一门槛

- 工具级可编辑 `WorkspaceCodeEditor` 必须显示双语撤销/重做工具栏，并以 CodeMirror 官方 history commands 驱动禁用状态和原生快捷键。
- 显式只读编辑器不得显示历史工具栏；同一共享面板同时承载可编辑与只读模式时，必须只在可编辑模式提供工具栏。
- 编辑栈只存在于当前编辑器实例，刷新后清空；不得写入草稿、执行历史、Web Storage、IndexedDB、同步或网络。
- 工具原有草稿、预设、严格文件导入、覆盖确认、敏感性和连续工作区协议保持不变；撤销导入值被视为用户主动编辑。
- 原生 Textarea 不会因为治理被静默迁移。已完成 Business Day、CIDR、Math、Unicode、Base、Mail、Compression 与 Binary Serialization 的目标长文本；日期/周末、短字段、文件字节态和结果继续排除。QR Code 因禁用平台持久化且未声明历史能力明确 No-Go。编码历史批次现已收尾；结构化短文、密钥和零持久化字段继续按风险排除。

## 工具与字段矩阵

| 工具或共享工作台                             | 可编辑且提供历史                             | 明确不提供历史                                |
| -------------------------------------------- | -------------------------------------------- | --------------------------------------------- |
| 六格式 Formatter                             | JSON/YAML/XML/TOML/INI/Properties 输入       | 格式化输出                                    |
| Data Diff                                    | 左右比较、Base/Patch 等可编辑面板            | 生成 Patch 与应用结果                         |
| Query Transform Lab                          | 来源、表达式                                 | 查询结果                                      |
| JSON Schema Mock                             | Schema、JSON 数据/样例                       | 生成结果                                      |
| Data Structure Generator                     | 来源数据                                     | 生成模型                                      |
| Code Formatter                               | 代码输入                                     | 处理结果                                      |
| Markdown Workbench                           | Markdown、HTML 来源及可编辑的转换后 Markdown | 安全 HTML 输出                                |
| Regex Tester                                 | 测试文本                                     | 替换预览                                      |
| Merge Conflict Resolver                      | 冲突源码                                     | 已解决结果、单个冲突的短自定义片段            |
| Data to SQL                                  | CSV/TSV/JSON 来源                            | 生成 SQL INSERT                               |
| CSV/TSV Viewer                               | 基础输入、Advanced 主数据                    | 表格预览、转换结果、XLSX 文件模式、第二合并源 |
| JSON-LD Workbench                            | JSON-LD 源码                                 | 分析卡片、结构化生成器字段                    |
| robots.txt Workbench                         | robots.txt 源码                              | 分析卡片、结构化生成器字段                    |
| Sitemap Workbench                            | Sitemap XML 源码                             | 分析卡片、结构化生成器字段                    |
| SQL DDL Generator                            | —                                            | 生成 SQL DDL                                  |
| Text Case / Line Processor / Text Statistics | 共享主输入                                   | 共享只读输出                                  |
| Text Diff                                    | Original、Changed                            | 渲染后的 Diff 结果                            |
| Text Escape                                  | 转义/反转义输入                              | 只读输出                                      |
| Text Generator                               | Slug、ASCII Art、Snippet 来源                | Lorem 参数模式、只读生成结果                  |
| URL Encoder                                  | URL 或 Query 来源                            | Query 条目短字段、只读输出                    |
| Punycode Converter                           | 域名或标签                                   | 只读输出、标签映射                            |
| Unicode Inspector                            | 不可见字符检查文本                           | 字符查询、二进制编码检测、可视化转义结果      |
| Base Encoder                                 | 文本编解码输入                               | 选中的二进制文件状态与只读输出                |
| Mail Encoding                                | 共享邮件编解码文本                           | 选中的二进制文件状态与只读输出                |
| Compression                                  | 压缩文本、解压 Hex/Base64 文本               | 选中的文件字节与只读输出                      |
| Binary Serialization                         | 动态 Schema、扩展 JSON、Hex/Base64 文本      | 路径/消息类型、文件字节与只读输出             |
| Commit Message Builder                       | 可选正文                                     | Header 短字段、Footer 与生成消息              |
| Conventional Commit Validator                | 完整提交消息                                 | 校验报告                                      |
| cURL Request Converter                       | cURL 源命令                                  | 结构化转换结果                                |
| Git Command Builder                          | Stage and commit 的消息、Pathspecs           | 其他工作流短字段与生成命令                    |
| Env Inspector                                | dotenv 主输入                                | 文件入口、揭示控件与脱敏结果                  |
| Dockerfile Analyzer                          | Dockerfile 主输入                            | 文件入口、揭示控件与脱敏结果                  |
| Docker Compose Analyzer                      | Compose YAML 主输入                          | 文件入口、揭示控件与脱敏结果                  |
| Kubernetes Manifest Analyzer                 | Kubernetes YAML 主输入                       | 文件入口、揭示控件与脱敏结果                  |
| Cache-Control Analyzer                       | Cache-Control Header                         | 消息语境与分析结果                            |
| CORS Analyzer                                | 响应、请求 Header                            | Origin、URL、Method、凭据与结果               |
| HTTP Header Analyzer                         | HTTP Header 段                               | 请求 URL 与脱敏结果                           |
| HTTP Request Builder                         | 原始 Body                                    | Method、URL、Query/Header 行与生成请求        |
| Database Connection Inspector                | 数据库连接串                                 | 方言、文件/揭示控件与脱敏结果                 |
| Gitignore Generator                          | 自定义规则                                   | 模板选项与生成结果                            |
| Request Code Generator                       | 启用后的原始 Body                            | 目标、Method、URL、Query/Header 行与生成代码  |
| Business Day Calculator                      | 每行一个的节假日列表                         | 日期、周末选项与计算结果                      |
| CIDR Matcher                                 | 地址归属模式的批量 IP 地址                   | 目标 CIDR、网络比较字段与结果                 |
| Math Calculator                              | 平均数模式的数值列表                         | 其他模式短数值字段、选择器与结果              |

当前源码共有 52 个静态可编辑实例、10 个静态只读实例和 1 个按 `readOnly` 切换的共享实例；六个格式化器、CSV/TSV、三个共享文本工具与 Text Diff 左右侧会在运行时复用实例，Binary Serialization 的 Schema 实例按文件动态扩展，其余条件分支只在对应模式挂载。

## 防回归契约

`editor-history-governance.test.ts` 自动验证：

- 所有导入 `WorkspaceCodeEditor` 的工具源码与可执行矩阵精确匹配，关联 slug 均已注册；
- 每个静态可编辑实例和条件实例都声明 `historyControls`，每个显式只读实例都不声明；
- 三类实例总数固定为 52/10/1，新增或改变编辑器时必须先完成产品边界审计；
- 已迁移的共享与自定义文本文件只允许保留显式只读 `WorkspaceTextarea`；Text Diff、开发文本及本批四个 DevOps 工具不得保留原生 Textarea；
- Text Escape、Text Generator、URL Encoder 与 Punycode Converter 必须保持 `local`、`normal` 和服务端零保留注册契约；
- Commit Message、Conventional Commit 与 Git Command 必须保持 `local`、`normal`，cURL Request Converter 必须保持 `local`、`secret`；四者都需为服务端零留存并声明离线与历史能力；
- Env、Dockerfile、Docker Compose 与 Kubernetes 必须保持 `local`、`secret`、服务端零留存，并声明离线、文件输入与历史能力；四者的严格单字段导入、512 KiB 上限及 `sanitized-opt-in-after-edit` 持久化政策不得漂移；
- 本批 Cache-Control、CORS、HTTP Header 与 HTTP Request 源码不得保留原生 Textarea；目标长字段必须进入 CodeMirror，短结构化字段与结果保持排除；
- Cache-Control、CORS、HTTP Header 与 HTTP Request 必须保持 `local`、服务端零留存、离线与历史能力；敏感级别分别固定为 `normal`、`personal`、`secret`、`secret`，CORS 两个编辑栈必须彼此独立；
- Database Connection、Gitignore 与 Request Code 源码不得保留原生 Textarea；目标长字段必须进入 CodeMirror，严格导入、条件挂载、短字段与结果边界保持不变；
- Database Connection、Gitignore 与 Request Code 必须保持 `local`、服务端零留存、离线和显式历史能力，敏感级别分别固定为 `secret`、`normal`、`secret`；Database 继续声明文件输入能力；
- Database 严格导入与 Gitignore/Request Code 示例替换必须形成独立可撤销步骤；Gitignore 模板勾选不得启用自定义文本栈，Request Code 未启用 Body 时不得挂载历史工具栏；
- Business Day、CIDR Matcher 与 Math Calculator 必须保持 `local`、服务端零留存、离线和显式历史能力，敏感级别分别为 `normal`、`personal`、`normal`；目标行式字段进入 CodeMirror，短字段、选择器和结果保持排除；
- 三工具的输出类型和主文本输入/输出工作区端口必须保持兼容；执行历史恢复、CIDR 示例替换与 Math 清空必须作为独立可撤销步骤，且不得新增结果侧工具栏；
- CIDR 切换网络比较、Math 切换非平均值模式时必须卸载目标实例并清空页面编辑栈；日期、周末和其他短字段不得启用目标撤销栈；
- QR Code 的原生 Textarea 候选必须继续存在，且 `secret`、`workspace.persistence: disabled` 与未声明历史能力的注册关系不得被本批静默改变。
- Unicode Inspector 必须保持 `local`、`normal`、服务端零留存、文件输入、离线和显式历史能力；只有不可见字符检查文本进入 CodeMirror，字符查询、二进制编码检测与只读转义结果保持排除，离开检查模式时卸载当前编辑栈。
- Base Encoder 必须保持 `local`、`normal`、服务端零留存、文件输入、离线、显式历史和主文本工作区端口；只有文本输入进入 CodeMirror，选择二进制文件时卸载编辑器并隐藏工具栏，回到文本态使用新栈，解码文本文件替换形成独立可撤销步骤，只读输出保持排除。
- Mail Encoding 必须保持 `local`、`normal`、服务端零留存、文件输入、离线、显式历史和主文本工作区端口；正文/MIME Header 与编码/解码切换复用共享文本栈，选择编码用二进制文件时卸载编辑器，文本文件替换形成独立可撤销步骤，只读输出保持排除。
- Compression 必须保持 `local`、`normal`、服务端零留存、文件输入、离线、显式历史和主文本工作区端口；压缩文本与解压 Hex/Base64 文本只在对应操作挂载独立栈，Hex/Base64 切换复用当前解压栈，文件模式卸载编辑器，文件字节与只读输出保持排除。
- Binary Serialization 必须保持 `local`、`normal`、服务端零留存、文件输入、离线、显式历史和主文本工作区端口；动态 Schema、扩展 JSON 与 Hex/Base64 文本使用独立栈，格式/操作/文件分支卸载后建立新栈，路径、消息类型、文件字节与输出保持排除。

## 编码历史模块收尾基线

Unicode、Base、Mail、Compression 与 Binary Serialization 共 8 个静态目标编辑器由 `encoding-history-module-contract.test.ts` 联合锁定；五工具保持本地、免费、普通敏感级别、服务端零留存、文件输入/输出、进度、取消、显式历史和主文本工作区端口。模块级 Chromium/Pixel 7 历史及主流程 20 项、键盘/axe 5 项、完整生产 PWA 99 项通过且 99 项按移动策略跳过。最终 PWA 为 51 条、11,826,110 字节，较模块起点增加 2,168 字节并保持 target。
