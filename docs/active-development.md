# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                          |
| -------- | ----------------------------------------------- |
| 状态     | CodeMirror 会话历史模块治理已完成               |
| 当前模块 | 易发现性与连续工作区                            |
| 当前任务 | 全部工具级 CodeMirror 采用者治理                |
| PWA 累计 | 51 条、11,837,753 字节；entries/bytes 均 target |
| 基线提交 | `bfbd719`（本任务启动基线）                     |
| 开始日期 | 2026-08-03                                      |

## 本次完成

- 新增十六个工具源码的可执行矩阵与 AST 契约，锁定注册工具、可编辑字段、只读排除和 18/10/1 实例总数。
- Data to SQL、CSV/TSV 基础与 Advanced 主数据、JSON-LD、robots.txt、Sitemap 和可编辑的转换后 Markdown 补齐会话撤销/重做。
- CSV Advanced 修复不存在的 `aria-labelledby` 目标；桌面、Pixel 7、键盘/axe 与零 Web Storage 持久化通过。
- 治理 Unit 3 项、相关组件 9 文件 38 项、全量 391 文件 3,024 项通过；完整生产 PWA 88 项通过、88 项按策略跳过。
- lint、格式与 276 页 build 通过；PWA 51 条、11,837,753 字节，保持 target。
- 未跟踪示例文件未读取、未修改、未暂存、未提交。

## 风险与锁定边界

- 工具级可编辑 CodeMirror 必须声明历史控件，显式只读实例必须排除；变更先更新可执行矩阵。
- 原生 Textarea 未在本治理中静默迁移；二进制、多模式、密钥和短结构字段仍按工具风险逐批审计。
- 真实双区域 staging、远端 CI/分支保护、人工隐私/VoiceOver 与 5–8 名试用仍未执行，销售保持关闭。

## 下一任务目标

纵向交付下一批四个原生主文本输入：把 Text Case Converter、Line Processor、Text Statistics 的共享 InputPanel 与 Text Diff 左右输入迁入共享 CodeMirror，会话历史、严格文件逐字段覆盖、草稿/执行历史和工作区持久化语义保持兼容；只读输出不新增控件。完成组件、Chromium、Pixel 7、axe 和生产离线验收后，再执行该批次治理。真实双区域 staging 演练继续作为权限到位后的发布旁线。
