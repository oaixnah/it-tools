# 严格文本文件导入治理矩阵

> 本页说明审计口径；可执行事实以 `src/lib/tools/text/strict-file-import-governance.ts` 为准。工具注册表仍是 slug 与隐私等级的产品事实来源。

## 统一门槛

- 每次只读取一个由用户明确选择的文件；文件名必须匹配扩展名或精确名称，非空 MIME 必须同时符合字段策略。
- 读取前后都检查工具专用字节上限，使用 fatal UTF-8 解码并拒绝 NUL；错误显示在目标字段侧。
- 非空字段必须逐字段确认覆盖，取消不改变该字段或同工具其他输入；待确认正文只留在当前页面内存。
- 未编辑导入不触发自动草稿、复制/下载/执行历史或同步。`zero` 工具始终排除草稿、预设、历史和工作区。
- `Base Encoder`、`Mail Encoding` 与 `Binary Serialization` 只在用户明确选择文本模式后保留 `File.text()`，其文件入口仍以原始字节/文本双路径为产品语义，不计入下表 31 个严格编辑器。

## 工具与字段矩阵

扩展名、精确文件名和 MIME 的完整数组由可执行矩阵中的 `strictFileImportPolicies` 锁定；下表的策略键与该对象一一对应。

| 工具（数量）                                      | 字段                           | 策略键                                                                      | 上限         | 导入后的持久化边界                 |
| ------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------- | ------------ | ---------------------------------- |
| JSON/YAML/XML/TOML/INI/Properties Formatter（6）  | `input`                        | `json` / `yaml` / `xml` / `toml` / `ini` / `properties`                     | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Code Formatter（1）                               | `code input`                   | `code-html` / `code-css` / `code-javascript` / `code-sql` / `code-markdown` | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Markdown Workbench（1）                           | `Markdown input`、`HTML input` | `markdown`、`html`                                                          | 5 MiB        | 逐字段；主动编辑后恢复既有显式规则 |
| Text Diff（1）                                    | `Original`、`Changed`          | `diff`                                                                      | 5 MiB        | 逐字段；主动编辑后恢复既有显式规则 |
| Merge Conflict Resolver（1）                      | `Conflicted text`              | `conflict`                                                                  | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Text Case / Line Processor / Text Statistics（3） | `Input`                        | `broad-text`                                                                | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Regex Tester（1）                                 | `Test text`                    | `regex`                                                                     | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Text Escape（1）                                  | `Input`                        | `escape`                                                                    | 5 MiB        | 主动编辑后恢复既有显式规则         |
| Text Generator（1）                               | `Source text`                  | `generator`                                                                 | 5 MiB        | 主动编辑后恢复既有显式规则         |
| URL Encoder（1）                                  | `Source text`                  | `url`                                                                       | 5 MiB        | 来源及未编辑派生参数均暂停持久化   |
| JOSE Inspector（1）                               | `JOSE token`                   | `jose`                                                                      | 5 MiB        | 主动编辑后仅恢复会话级显式规则     |
| Punycode Converter（1）                           | `Source text`                  | `punycode`                                                                  | 5 MiB        | 主动编辑后仅恢复会话级显式规则     |
| AES-GCM Envelope（1）                             | `Envelope JSON`                | `aes-envelope`                                                              | 约 66.75 MiB | 主动编辑后仅恢复会话级显式规则     |
| Secret / Personal Data Scanner（2）               | `Text to scan`                 | `secret-scan` / `personal-scan`                                             | 1 MiB        | `zero`                             |
| Text Redactor（1）                                | `Source text`                  | `redactor`                                                                  | 1 MiB        | `zero`                             |
| Database Connection Inspector（1）                | `Database connection string`   | `connection`                                                                | 512 KiB      | 主动编辑后只允许既有脱敏快照/历史  |
| Env / Dockerfile / Compose / Kubernetes（4）      | 各工具主配置字段               | `dotenv` / `dockerfile` / `devops-yaml`                                     | 512 KiB      | 主动编辑后只允许既有脱敏快照/历史  |
| SVG Sanitizer / Formatter / Converter（3）        | `SVG source`                   | `svg`                                                                       | 2 MiB        | `zero`；净化先行                   |

合计 31 个工具；Markdown 与 Text Diff 的多字段仍分别确认，不按整页替换。

## 防回归契约

`strict-file-import-governance.test.ts` 自动验证：

- 31 个 slug 均已注册、字段与策略键唯一有效，六个 `zero` 工具名单固定；
- 每个策略都接受名称与 MIME 同时匹配的 UTF-8，拒绝错误扩展名、错误 MIME 和 NUL；
- React 工具中的严格读取采用者清单精确匹配，旧 `readStrictUtf8ConfigFile` 不得回流；
- 直接 `.text()` 只允许出现在三个明确的二进制/文本双路径工具中。
