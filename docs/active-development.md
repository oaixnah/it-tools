# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                          |
| -------- | ----------------------------------------------- |
| 状态     | 剩余显式历史长输入迁移已完成                    |
| 当前模块 | 易发现性与连续工作区                            |
| 当前任务 | 三个显式历史工具的剩余长输入迁移                |
| PWA 累计 | 51 条、11,823,415 字节；entries/bytes 均 target |
| 基线提交 | `8ca9bf1`（本任务启动基线）                     |
| 开始日期 | 2026-08-03                                      |

## 本次完成

- 复审后将 Database Connection、Gitignore 与 Request Code 组成已有显式历史能力批次；QR Code 因禁用持久化且未声明历史继续排除。
- 数据库连接串、Gitignore 自定义规则与条件挂载的 Request Code Body 接入 plain-text CodeMirror 会话撤销/重做。
- Database 严格文件导入、512 KiB、未编辑导入持久化暂停与脱敏历史保持不变。
- Gitignore 安全预设继续排除自定义正文；Request Code 关闭再开启 Body 保留内容但按新实例清空撤销栈。
- AST 治理锁定 41 个静态可编辑、10 个只读和 1 个条件实例；QR 原生 Textarea 及禁用持久化边界保持明确。
- 定向组件/治理 4 文件 21 项、全量 391 文件 3,031 项、Chromium/Pixel 7 两项、键盘/axe、请求/Web Storage/IndexedDB 哨兵通过。
- 276 页 build 与生产冷启动离线通过；PWA 51 条、11,823,415 字节，保持 target。
- 未跟踪示例文件未读取、未修改、未暂存、未提交。

## 涉及工作树

- 三个工具工作台与组件测试；编辑历史治理源码/测试/矩阵。
- UX、无障碍和生产 PWA 验收；进度、历史和本交接文档。

## 风险与锁定边界

- 三工具的注册敏感级别、Database 严格导入/脱敏、Gitignore 预设排除、Request Code 条件栈及完整 PWA 尚需独立模块治理。
- QR Code 仍为单独候选；在是否提供纯会话撤销的产品决策前，不改变其禁用持久化和无历史能力边界。
- 真实双区域 staging、远端 CI/分支保护、人工隐私/VoiceOver 与 5–8 名试用仍未执行，销售保持关闭。

## 下一任务目标

执行 Database Connection Inspector、Gitignore Generator 与 Request Code Generator 的会话历史模块治理：锁定 `secret`/`normal`/`secret` 注册、严格导入与脱敏快照、安全预设排除、条件挂载栈、短字段/结果排除及零隐式持久化；完成完整 Chromium/Pixel 7、键盘/axe、请求/存储哨兵、全量生产 PWA 和体积审计。QR Code 继续保持排除。
