# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                              |
| -------- | ----------------------------------- |
| 状态     | SVG Formatter & Minifier 已完成     |
| 当前模块 | SVG 安全查看与转换                  |
| 当前任务 | SVG Converter                       |
| 当前目标 | 只把净化结果转换为 PNG 或 Data URI  |
| PWA 累计 | 34 条、13,735,648 字节；全部目标档  |
| 基线提交 | `ec5d349`（SVG Sanitizer & Viewer） |
| 开始日期 | 2026-07-31                          |

## 已完成

- SVG Sanitizer & Viewer 以 `@xmldom/xmldom` 严格解析无 NUL、DOCTYPE、ENTITY、处理指令的 SVG，并重新构建 allowlist 文档。
- 首版保留受控图形、渐变、文本、局部 IRI 与表现属性；移除脚本、foreignObject、style、事件、外部/data 引用、动画、滤镜、未知节点/属性、注释、重复 ID 和悬空引用。
- 诊断只含稳定 code、通用 path 和策略消息，不含元素名、属性名、原值、文本节点或 URL；固定输出 `sanitized.svg` 与 `svg-sanitization-report.json`。
- 双语工作台支持严格 UTF-8 文件导入、示例、重置、字段错误、只消费净化制品的 Blob `<img>` 预览、复制与双下载。
- 注册为 `secret`、`retention: none`；无历史、预设、工作区端口、网络、服务端、依赖或 Worker 增量。
- 资源边界锁定 2 MiB 输入、50,000 元素、200,000 属性、256 层、10,000 条诊断与 4 MiB 文本输出。
- 核心/组件/平台注册与搜索 5 文件 159 项通过；Sanitizer 核心与组件 17 项通过；定向 lint 与格式检查通过。
- Chromium 与 Pixel 7 主流程、固定文件名、剪贴板、网络/存储哨兵、双语、键盘/axe 均通过。
- 生产构建 247 页、118 个工具；冷启动生产离线执行通过。PWA 34 条、13,702,040 字节，较模块基线增加 208,811 字节，最大块 2,904,130 字节，无新 Worker。
- SVG Formatter & Minifier 强制先调用同一净化核心；pretty 只为元素型分支增加两个空格缩进，minified 只删除元素间空白，文本分支逐字保留。
- 公共契约新增 `SvgFormattingMode`、`FormatSvgRequest` 与 `FormattedSvg`；固定输出 `formatted.svg` 或 `minified.svg`，属性顺序和转义确定。
- 双语导入、示例/重置、模式切换、净化摘要、无源值诊断、复制/下载、`secret` 零持久化和无工作区端口均完成。
- 核心/组件/平台注册与搜索 6 文件 165 项通过；SVG 净化/格式化核心与 Formatter 组件 22 项通过；全仓 lint 与格式检查通过。
- Chromium、Pixel 7、键盘/axe、网络/存储、固定文件名、双语和生产冷启动离线均通过。
- 生产构建 249 页、119 个工具；PWA 34 条、13,735,648 字节，较模块基线增加 242,419 字节，最大块 2,915,264 字节，无新 Worker。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 模块锁定决策

- 模块依次交付 SVG Sanitizer & Viewer、SVG Formatter & Minifier、SVG Converter，第三个工具后独立治理。
- 三工具共享版本 1 分析、无源值诊断、净化制品与严格 allowlist；任何预览、格式化、压缩、Data URI 或 PNG 都只消费净化结果。
- SVG 输入最多 2 MiB、50,000 元素、200,000 属性、深度 256，文本输出 4 MiB；PNG 最长边 8,192、40 MP、25 MiB 输出和 30 秒执行上限。
- 三工具均为 `secret`、`retention: none`，无历史、预设或工作区端口；不保存文件名、原文、文本节点、URL、结果或 PNG 字节。
- 复用现有 XML 依赖和图片 Worker，不新增依赖、网络、服务端路由或 Worker 条目；模块上限 34 条且不超过 14,017,517 字节。
- SVGZ、CSS/style、外部/data 引用、字体、滤镜、SMIL/动画、脚本、foreignObject、源保真格式化、批处理和远程抓取后置。

## 风险与治理

- Sanitizer 只保证符合首版 allowlist，不证明原文件可信、视觉等价、无社会工程内容或适合第三方渲染器。
- Formatter/Minifier 必须先调用同一净化核心；不能从源文档保留被移除内容，也不能引入 CSS 或引用解析旁路。
- 账户、云同步、远程资源、部署和真实用户协调不属于当前授权。

## 下一任务目标

纵向交付 SVG Converter：只消费共享净化制品，提供安全 SVG 到 PNG 与 Data URI 的本地转换、受控尺寸与固定文件名，复用现有图片 Worker 和资源上限；提供双语导入、示例/重置、模式/尺寸设置、预览、复制或下载、零持久化，并完成核心、组件、桌面、Pixel 7、键盘/axe、网络/存储、生产构建和冷启动离线验收后创建单一提交。未经新授权不推送、不创建 PR、不部署。
