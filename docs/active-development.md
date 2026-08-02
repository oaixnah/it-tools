# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                          |
| -------- | ----------------------------------------------- |
| 状态     | 自定义文本入口严格文件导入已完成                |
| 当前模块 | 易发现性与连续工作区                            |
| 当前任务 | 四个自定义文本文件入口统一                      |
| PWA 累计 | 51 条、11,827,366 字节；entries/bytes 均 target |
| 基线提交 | `1e395e9`（本任务启动基线）                     |
| 开始日期 | 2026-08-03                                      |

## 本次完成

- Regex Tester、Text Escape、Text Generator 与 URL Encoder 使用共享严格导入控制器，按工具声明匹配扩展名/MIME，统一 5 MiB、fatal UTF-8、NUL 拒绝、字段侧错误与非空覆盖确认。
- 四工具未编辑导入暂停自动草稿并跳过运行历史；URL Encoder 同时追踪由文件解析且未编辑的查询参数，主动编辑参数后恢复历史。
- 旧宽松 `readTextFile` 已移除；待确认正文只在当前页面内存，TypeScript 浏览器 MIME `video/mp2t` 仍需源码扩展名匹配。
- 帮助页更新十七工具隐私边界；定向组件 24 项、全量 389 文件 3,007 项通过。
- Chromium/Pixel 7 四工具流程 2 项、键盘/axe 1 项、生产断网 1 项通过；lint、格式和 276 页 build 通过。
- PWA 为 51 条、11,827,366 字节，entries/bytes 均为 target；未跟踪示例文件未修改、未暂存、未提交。

## 风险与锁定边界

- 文件正文只在用户选择后由浏览器本地读取；待确认值不持久化、不上传，首次主动编辑才恢复工具既有显式草稿/历史。
- 多输入工具必须继续采用逐字段目标与覆盖确认，不能使用整工作区替换语义。
- 真实双区域 staging、远端 CI/分支保护、人工隐私/VoiceOver 与 5–8 名试用仍未执行，销售保持关闭。

## 下一任务目标

审计 JOSE Inspector、Punycode Converter 与 AES-GCM Envelope 三个仍直接调用 `File.text()` 的敏感/编码文本入口，并区分 Base Encoder、Mail Encoding 与 Binary Serialization 的刻意二进制读取；按各工具现有限制、字段覆盖和历史脱敏语义锁定下一批。真实双区域 staging 演练继续作为权限到位后的发布旁线。
