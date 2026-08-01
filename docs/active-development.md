# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                   |
| -------- | ---------------------------------------- |
| 状态     | PDF 单文件连续工作区已实现并通过定向验收 |
| 当前模块 | 文件、二进制与批处理平台                 |
| 当前任务 | PDF 隐私三工具的内存文件交接收口         |
| PWA 累计 | 40 条、14,088,661 字节；全部 target 档   |
| 基线提交 | `8cb31d1`（内存文件交接基础）            |
| 开始日期 | 2026-08-01                               |

## 成功标准

- Metadata Inspector 接收 PDF；Metadata Remover 与 Text Watermark 接收并输出 PDF。
- 输入端口固定 `application/pdf`/25 MiB，输出端口固定 `application/pdf`/100 MiB，旧文本和图片端口保持兼容。
- 连续工作区按当前结果实际字节筛选目标；超出目标输入上限的结果不会提供不可用入口。
- 文件只存在当前应用内存，待接收交接 10 分钟失效，不进入草稿、预设、历史或 Web Storage。
- Chromium、Pixel 7、键盘/axe 与生产冷启动离线壳完成真实 PDF 交接。

## 已完成

- 三工具注册显式 PDF 文件端口并保持 `secret`、`retention: none`、持久化禁用。
- Inspector 接入内存文件输入；Remover 与 Watermark 接入输入和固定名结果输出。
- 兼容目标除 MIME 外按实际 Blob 大小过滤，避免将 25–100 MiB 结果发送到 25 MiB 输入端口。
- 真实流程验证 `metadata-cleared.pdf` 可直接发送到 Metadata Inspector 并再次本地检查。
- 页面隐私文案明确文件可在兼容 PDF 工具间内存流转，但不上传、不记录、不持久化。
- Unit/组件 6 文件 124 项通过；Chromium/Pixel 7 交接 2 项、既有 PDF 主流程 6 项、axe 1 项、生产离线 1 项通过。
- 生产构建 270 页；PWA 40 条、14,088,661 字节，条目和体积保持 target 档且无需治理。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 风险与剩余边界

- 当前 PDF Inspector 不输出可传递的 JSON 报告；本切片只建立 PDF 文件输入/变换闭环。
- PDF 页面合并、提取和整理仍使用多文件/页面模型，需在批处理队列前独立设计接收语义。
- 多文件、文件夹、批处理队列、进度聚合、失败重试和可保存工作流尚未实现。
- 文件交接不跨标签、不跨刷新、不持久化；账户、同步、支付和 Pro 权益仍后置。

## 下一任务目标

提交本 PDF 平台切片。下一交付为 Archive Inspector、Archive Creator 与 Archive Entry Extractor 的归档文件端口和单文件交接，锁定 ZIP/TAR/Gzip MIME、输入/输出大小及通用二进制提取结果语义。
