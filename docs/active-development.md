# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | PDF 文档隐私与发布模块已锁定       |
| 当前模块 | PDF 文档隐私与发布基础             |
| 当前任务 | PDF Metadata Inspector             |
| 当前目标 | 标准 Info/XMP 存在性本地只读报告   |
| PWA 累计 | 34 条、13,201,008 字节；全部目标档 |
| 基线提交 | `fc85a38`（项目配置治理已验证）    |
| 开始日期 | 2026-07-31                         |

## 已完成

- 项目配置模块以 3.95 分锁定 Gitignore、EditorConfig、Prettier 和 ESLint 四工具。
- 共享版本化文本制品、64 KiB 输入、500 行、512 字节单行和 256 KiB 输出上限。
- Gitignore 组合九类模板与逐字自定义规则；核心固定 `.gitignore`，UI 提示浏览器净化前导点。
- EditorConfig 固定通用键序、五字符集、三换行符及六类规范覆盖段。
- Prettier 以统一选项模型生成 `.prettierrc.json` 或 `prettier.config.mjs` 及三类 overrides。
- ESLint 生成固定名 `eslint.config.mjs`，支持 JS/TS、Browser/Node、React、忽略组和两种规则策略。
- ESLint 依赖清单与 pnpm 提示稳定输出，不扫描、不下载、不执行 lint 或加载生成配置。
- 四工具均为 `normal`、`retention: none`、显式历史、结构化安全预设和仅内存文本传递。
- ESLint 核心/组件/平台注册 8 文件 168 项、lint、格式、Chromium、Pixel 7 和键盘/axe 通过。
- ESLint 无 POST、固定下载名、双语、工作区端口及生产冷启动离线通过。
- 生产构建 227 页、注册 108 个工具；PWA 34 条、13,199,356 字节，最大块 2,712,646 字节。
- 模块相对 13,067,499 字节基线增加 131,857 字节，未新增条目，守住 512 KiB 预留。
- 治理将四核心的字段错误、UTF-8 字节计量和 256 KiB 输出上限收敛为共享实现，公共行为不变。
- 模块契约锁定四工具资源、`normal` 本地零保留、显式历史、输出端口和互相关联。
- 核心/组件/平台注册 12 文件 179 项、lint 与格式检查通过。
- 四工具 Chromium/Pixel 7 共 8 项、键盘/axe 4 项、网络与存储哨兵通过。
- 完整生产 PWA 54 项通过、54 项按移动策略跳过；108 工具双语离线壳及全部 Worker 通过。
- 治理构建 227 页；PWA 34 条、13,201,008 字节，最大块 2,713,472 字节，全部目标档。
- 模块最终增加 133,509 字节且无新增条目，守住 512 KiB 预留。
- 候选复评中 PDF 文档隐私与发布基础以 4.40 分成为最高成熟本地候选。
- 模块锁定 Metadata Inspector、Metadata Remover、Text Watermark 三工具。
- 三工具复用 `pdf-lib@1.17.1`、单 PDF Worker、25 MiB、2,000 页、100 MiB 和 60 秒上限。
- 三工具均为 `secret` 零持久化，不保留文件名、字节、元数据或水印文本。
- Inspector 报告标准 Info 字段、日期、页数及目录 XMP 存在性，固定名 `pdf-metadata-report.json`。
- Remover 删除 Info 字典和目录 XMP，固定名 `metadata-cleared.pdf`，不宣称法证级清理。
- Watermark 固定可打印 ASCII、Helvetica、全页居中、受控字号/透明度/颜色/角度及 `watermarked.pdf`。
- 不新增依赖、网络、服务端或 Worker 条目；模块预留 0 条和 256 KiB。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 风险与治理

- Info/XMP 清除不等于法证级脱敏，不检查页面内容、附件、表单、批注或任意私有对象。
- Unicode/自定义字体、图片/平铺水印、页面范围、预览、密码和签名保真继续后置。
- PDF 写入会使现有数字签名失效；Inspector 保持只读。

## 下一任务目标

纵向交付 PDF Metadata Inspector：扩展现有 PDF Worker 协议，以只读方式返回标题、作者、主题、关键词、Creator、Producer、创建/修改日期、页数和 XMP 存在性；严格拒绝空文件、非 PDF、超限、加密或损坏输入，固定 JSON 报告名。完成双语文件工作台、字段展示、复制/下载、取消、零持久化、桌面、Pixel 7、键盘/axe、网络/存储与生产离线验收后创建单一提交。未经新授权不推送、不创建 PR、不部署。
