# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | Prompt Variable Template 已完成    |
| 当前模块 | AI 开发辅助                        |
| 当前任务 | Structured Output / Tool Calling   |
| 当前目标 | 完成严格 Schema 与定义生成         |
| PWA 累计 | 31 条、11,094,787 字节；全部目标档 |
| 基线提交 | `0347ef5`（Prompt Diff 已验证）    |
| 开始日期 | 2026-07-30                         |

## 已完成

- File Type Inspector 已比较 Magic、扩展名与浏览器 MIME，并覆盖六类一致性结果。
- Text Encoding Inspector 已分级 BOM、严格 UTF、结构推断、ASCII 歧义和统计候选。
- Hex Viewer 固定每页 256 字节、每行 16 字节，支持任意偏移和稳定大写地址。
- Hex 支持十进制/`0x` 跳转、首页、前后页、末页及固定名当前页复制下载。
- Archive Inspector 只读列出 ZIP 中央目录、TAR 头部及 Gzip 头尾元数据。
- 归档检查固定 10,000 条目、8 MiB 元数据和 30 秒上限，诊断损坏、截断、加密与超限。
- 共享 Worker 执行器已提升到平台层，30 秒上限由共享类型和模块契约锁定。
- 四工具互相关联并保留各自相邻工作流；均为 `secret` 零持久化且无工作区端口。
- 模块 Unit 12 文件 183 项、组件 5 文件 19 项、Chromium 8、Pixel 7 4 项通过。
- 键盘/axe 4 项及完整生产 PWA 32 项通过、32 项按移动端条件跳过。
- 生产构建 183 页；PWA 29 条、7,575,567 字节，最大块 2,469,775，目标档。
- Cron 数字输入已使用小尺寸共享控件，请求代码与 Wi-Fi Checkbox 已统一紧凑标签。
- Sitemap 原生选择框已替换为共享 Select，动态标签辅助函数仍受全局契约检查。
- 完整组件 99 文件 447 项、lint 和格式检查通过，公开工具行为与 PWA 不变。
- 用户批准 OpenAI 首发、离线快照、未知模型拒绝、五工具模块和官方只读文档源。
- 版本 1 快照锁定 GPT-5.6 Sol/Terra/Luna、USD 价格、上下文、倍率、来源与日期。
- Tokenizer 固定 `@dqbd/tiktoken@1.0.22`/`o200k_base`，只承诺纯文本本地计数。
- 受测生成器拒绝重复模型、非官方来源、无效价格及不受支持的 Tokenizer 策略。
- LLM Tokenizer 接受最多 1 MiB UTF-8，AI 模块共享 Worker 支持取消和 30 秒超时。
- 三个具体模型共享纯文本编码，输出 Token、字符、字节、上下文占比和剩余额度。
- 双语工作台、固定名 JSON、中文搜索、Chromium、Pixel 7、键盘/axe 均通过。
- Prompt Diff 接受双侧各 1 MiB UTF-8，支持行/词粒度、空白忽略与换行标准化。
- 可聚焦差异视图保留当前页内容；固定名 JSON 只输出稳定统计、指标和选项。
- 文本 Diff 共用纯函数，公开 Text Diff 契约不变；Prompt Diff 复用 AI 共享 Worker。
- 核心/组件/平台注册 8 文件 111 项、Chromium/Pixel 7 2 项及键盘/axe 通过。
- 生产构建 187 页；双工具冷启动离线通过，PWA 31 条、11,056,019 字节，目标档。
- Prompt Variable Template 固定 `{{name}}`、ASCII 标识符、大小写敏感与首次引用顺序。
- 重复定义、缺失值、非法语法和资源超限阻断；空值有效，未使用值只在页面警告。
- `\{{` 输出字面量开分隔符，值逐字插入；渲染结果和三类输入均限制资源边界。
- 固定名报告只含计数和语法契约；模板、变量名、值与渲染结果均不进入报告。
- 核心/组件/平台注册 4 文件 104 项、Chromium/Pixel 7 2 项及键盘/axe 通过。
- 生产构建 189 页；冷启动离线通过，PWA 31 条、11,094,787 字节，目标档。
- `secret` 零持久化、无工作区端口、无服务端或输入外发；用户未跟踪文件保持不变。

## 风险与治理

- 文件检查首版仍禁止解压、写盘、嵌套归档、密码破解、恶意软件判断和远程文件。
- Tokenizer 已使用模块预留的 2 条；Prompt Diff 未新增条目，后续工具同样不得新增。
- 当前 PWA 比模块规划上限少 675,084 字节，仍需在治理节点复核完整套件。
- 本地计数不覆盖图片、文件、工具 Schema、消息边界或其他完整 API 请求结构。
- Tokenizer 输入上限 1 MiB，使用可取消、30 秒超时 Worker；五工具均为 `secret`。
- 远端 CI、人工辅助技术、隐私和目标用户证据继续独立；发布状态不提升。

## 下一任务目标

纵向交付 Structured Output / Tool Calling Definition：以 OpenAI 首版契约生成 `response_format.json_schema` 与 function tool 两种确定性 JSON，严格解析最多 1 MiB Schema，校验名称、描述、对象根、properties、required 与 `additionalProperties` 边界，不调用模型或执行工具。新增双语模式切换、结构诊断、复制下载与不含 Schema/描述的脱敏报告，保持 `secret` 零持久化且不新增 Worker 或默认预缓存条目；完成 Unit/组件、Chromium、Pixel 7、键盘/axe 和生产离线后更新交接并创建单一 `feat:` 提交。
