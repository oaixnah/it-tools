# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | Linear Barcode 已纵向交付          |
| 当前模块 | Linear / Retail / Matrix Barcode   |
| 当前任务 | 纵向交付 Retail Barcode Generator  |
| 当前目标 | 生成严格 EAN-13/8 与 UPC-A 制品    |
| PWA 累计 | 35 条、14,132,363 字节；全部目标档 |
| 基线提交 | `34b73d7`（条码模块范围锁定）      |
| 开始日期 | 2026-08-01                         |

## 已完成

- 多制式条码以 3.55 分成为剩余最高成熟本地候选；用户/复用/隐私/架构/证据速度评分为 3/4/4/4/3。
- 官方 `@bwip-js/generic@4.11.2` 为零依赖纯 JavaScript，支持具名编码器 tree-shaking、SVG 与计划内全部制式。
- 模块锁定 Linear（Code 128/39）、Retail（EAN-13/8、UPC-A）和 Matrix（Data Matrix/PDF417）三工具。
- 共享 `BarcodeAppearance`、`GeneratedBarcode`、Worker 协议、稳定错误、SVG/PNG 和固定文件名；仅一个按需 Worker。
- 三工具均为 `secret`、零留存、禁用草稿/历史/预设；工作区只做当前内存文本传递。
- 总输入 2 KiB；Linear 128 字节、Matrix 1,500 字节；SVG 2 MiB、PNG 8 MiB、最长边 4,096、30 秒。
- PWA 以当前 34 条、13,969,173 字节为基线，预留最多 1 条和 1.5 MiB，预计低于 warning。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。
- Linear Barcode 已接入零依赖 `@bwip-js/generic@4.11.2` 的具名 Code 128/39 编码器和共享条码 Worker。
- 纯核心严格校验可打印 ASCII、Code 39 字符集、128 字节输入、外观、内部 SVG 安全、输出与尺寸上限。
- 双语工作台提供示例、重置、制式和外观设置、取消、预览及固定名 `linear-barcode.svg/.png` 导出。
- 注册为 `secret`、零留存、禁用历史/草稿/预设；内存工作区输入条码值并输出 SVG。
- 核心/组件/平台注册 6 文件 172 项通过；lint、格式、桌面/Pixel 7、键盘/axe、网络/存储哨兵通过。
- 生产构建 263 页；冷启动离线 1 项通过；PWA 35 条、14,132,363 字节，最大块 2,993,554 字节，目标档。

## Retail Barcode 锁定边界

- 公共契约新增 `RetailBarcodeSymbology`、`RetailBarcodeRequest`，继续复用共享外观、制品、Worker 和导出实现。
- 首版只支持 EAN-13、EAN-8 与 UPC-A；接受纯数字，允许省略校验位并确定性计算，显式校验位必须正确。
- 返回规范化完整数字和校验位来源；输入不得自动修剪、删除空格或改写分隔符。
- 固定 SVG/PNG 文件名并保持相同输出、尺寸与 30 秒上限；注册仍为 `secret` 零留存和内存文本端口。
- UPC-E、ISBN/ISSN、GS1 附加码、价格扩展、任意尺寸、批量标签、打印排版和扫描识别后置。

## 下一任务目标

完成 Retail Barcode Generator 的纯核心、共享 Worker 扩展、双语 UI、注册、定向测试、桌面/Pixel 7、键盘/axe、生产构建、冷启动离线、文档和单一提交。未经新授权不推送、不创建 PR、不部署。
