# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                   |
| -------- | ---------------------------------------- |
| 状态     | 归档单文件连续工作区已实现并通过定向验收 |
| 当前模块 | 文件、二进制与批处理平台                 |
| 当前任务 | Archive 三工具的内存文件交接收口         |
| PWA 累计 | 40 条、14,090,570 字节；全部 target 档   |
| 基线提交 | `c0904d6`（PDF 单文件连续工作区）        |
| 开始日期 | 2026-08-01                               |

## 成功标准

- Inspector 与 Entry Extractor 接收 ZIP/TAR/Gzip；Creator 接收任意 25 MiB 单文件并输出归档。
- Creator 输出限制 100 MiB；Extractor 固定输出 50 MiB `application/octet-stream` 二进制结果。
- 沿用既有覆盖确认、10 分钟失效和实际 Blob 大小过滤，不修改端口协议或存储结构。
- 文件名、路径和字节只在当前应用内存，不进入草稿、预设、历史或 Web Storage。
- Chromium、Pixel 7、键盘/axe 与生产冷启动离线壳完成真实 ZIP 创建到提取交接。

## 已完成

- 三工具注册显式归档/二进制文件端口并保持 `secret`、`retention: none`、持久化禁用。
- Creator 的传入交接替换当前文件列表，手动多文件创建语义保持不变；Inspector/Extractor 复用原选择校验。
- 真实流程验证 `archive.zip` 可在当前内存发送到 Entry Extractor，列举并输出固定名结果。
- 图片结果现在也可发送到 Archive Creator；归档输出只显示 MIME 与大小均兼容的目标。
- 页面隐私文案明确文件可在兼容工具间内存流转，但不上传、不记录、不持久化。
- Unit/组件 6 文件 130 项；Chromium/Pixel 7 交接 2 项、既有归档主流程 6 项、axe 与生产离线各 1 项通过。
- 生产构建 270 页；PWA 40 条、14,090,570 字节，条目和体积保持 target 档且无需治理。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 风险与剩余边界

- `extracted-entry.bin` 暂无兼容输入目标；下一切片先为三个文件检查工具补通用二进制输入。
- Creator 的交接输入仍是单文件；手动多文件、PDF 页面工具和真正批处理需统一任务模型。
- 多文件、文件夹、批处理队列、进度聚合、失败重试和可保存工作流尚未实现。
- 文件交接不跨标签、不跨刷新、不持久化；账户、同步、支付和 Pro 权益仍后置。

## 下一任务目标

提交本归档平台切片。下一交付为 File Type Inspector、Text Encoding Inspector 与 Hex Viewer 的通用二进制输入端口，使 `extracted-entry.bin` 可继续检查；随后再设计多文件批处理任务、进度、取消、部分失败与资源预算契约。
