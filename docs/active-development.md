# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | 多制式本地条码模块已锁定           |
| 当前模块 | Linear / Retail / Matrix Barcode   |
| 当前任务 | 纵向交付 Linear Barcode Generator  |
| 当前目标 | 生成严格 Code 128 与 Code 39 制品  |
| PWA 累计 | 34 条、13,969,173 字节；全部目标档 |
| 基线提交 | `32792d6`（通信与位置 QR 治理）    |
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

## Linear Barcode 锁定边界

- 公共契约为 `LinearBarcodeSymbology`、`LinearBarcodeRequest`、共享 `BarcodeAppearance` 与 `GeneratedBarcode`。
- Code 128 接受 1–128 个可打印 ASCII 字节；Code 39 只接受大写 `A-Z`、数字、空格及 `-. $/+%`，不自动改写。
- 外观固定 scale 1–6、padding 0–32、六位不同前景/背景色、可选人类可读文本；固定 SVG/PNG 下载名。
- Worker 严格返回内部生成的 SVG 与尺寸，PNG 在浏览器从该 SVG 生成；超时、容量、输出和尺寸失败关闭。
- GS1-128、Code 39 扩展模式、控制字符、二进制、旋转、字体、任意高度/宽度和扫描识别后置。

## 下一任务目标

完成 Linear Barcode Generator 的依赖接入、纯核心、共享 Worker、双语 UI、注册、定向测试、桌面/Pixel 7、键盘/axe、生产构建、冷启动离线、文档和单一提交。未经新授权不推送、不创建 PR、不部署。
