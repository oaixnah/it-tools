# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                 |
| -------- | -------------------------------------- |
| 状态     | 四个高级数据编辑器会话历史已完成       |
| 当前模块 | 易发现性与连续工作区                   |
| 当前任务 | 第二批 CodeMirror 撤销/重做采用        |
| PWA 累计 | 51 条、11,816,365 字节；全部 target 档 |
| 基线提交 | `2fa2a43`（本任务启动基线）            |
| 开始日期 | 2026-08-03                             |

## 本次完成

- Data Diff 左右输入、基础文档和 JSON Patch 四个编辑器接入双语会话撤销/重做；只读结果不显示控件。
- Query Transform Lab 的来源/表达式、JSON Schema Mock 的 Schema/数据/样例、Data Structure Generator 的来源输入接入同一控件。
- 全部按钮与 CodeMirror 原生快捷键共用真实历史栈，不创建内容快照或修改历史/草稿存储协议。
- 编辑栈只在当前页面内存，刷新清空；标记值不写 localStorage/sessionStorage，普通显式草稿/执行历史语义不变。
- 相关组件 2 文件 11 项、Chromium 主流程与键盘/axe 2 项、Pixel 7 1 项、生产冷启动离线 2 项通过。
- lint、格式与 276 页 production build 通过；PWA 51 条、11,816,365 字节，entries/bytes 均为 target。
- 未跟踪的 `ravel-api-example.txt` 未读取、未修改、未暂存、未提交。

## 风险与锁定边界

- 只读结果不得获得编辑历史控件；模式切换仍以各工具现有内容替换语义为准。
- 多输入工具的文件导入必须先明确目标字段和逐字段覆盖语义，不能照搬单输入格式化器。
- 真实双区域 staging、远端 CI/分支保护、人工隐私/VoiceOver 与 5–8 名试用仍未执行，销售保持关闭。

## 下一任务目标

审计 Code Formatter、Markdown Preview、Text Diff 与 Merge Conflict Resolver 现有文件入口，纵向统一严格 UTF-8、各工具既有资源上限、明确目标字段、非空覆盖确认与零隐式持久化；多输入工具必须分别确认导入目标。真实双区域 staging 演练继续作为权限到位后的发布旁线。
