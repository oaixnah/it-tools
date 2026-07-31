# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | SVG 安全处理模块已锁定             |
| 当前模块 | SVG 安全查看与转换                 |
| 当前任务 | SVG Sanitizer & Viewer             |
| 当前目标 | 严格净化并只预览安全 SVG           |
| PWA 累计 | 34 条、13,493,229 字节；全部目标档 |
| 基线提交 | `ab0c33e`（Git 工作流模块治理）    |
| 开始日期 | 2026-07-31                         |

## 已完成与锁定决策

- 敏感数据三工具及模块治理已完成；114 个工具均有生产冷启动离线证据。
- Conventional Commit Validator 已完成：版本 1 解析 header、正文和尾部 footer，覆盖 11 个内置类型、scope、`!` 与 BREAKING CHANGE。
- 语法/资源错误和可展示的不合规报告分离；错误与风格警告带稳定 code、path、行列，CRLF 规范化且不访问仓库。
- 核心、组件与平台定向 5 文件 159 项通过；Chromium、Pixel 7、键盘/axe、网络/存储、历史/预设/工作区和生产离线均通过。
- 生产构建 241 页、115 个工具；PWA 34 条、13,407,182 字节，最大块 2,773,982 字节，模块累计增加 37,710 字节。
- Commit Message Builder 已完成：内置类型、scope、description、正文、breaking 说明和最多 100 项 Footer 结构化生成，并由共享解析器做零警告语义一致性自校验。
- 构建器拒绝 NUL、重复或非法 Footer、歧义正文、首行/行数/字节超限；产物固定为 `commit-message.txt`，不读取仓库或调用 Git。
- 核心、组件与平台定向 6 文件 185 项通过；Chromium、Pixel 7、键盘/axe、网络/存储、历史/预设/工作区和生产离线均通过。
- 生产构建 243 页、116 个工具；PWA 34 条、13,450,475 字节，最大块 2,789,467 字节，模块累计增加 81,003 字节。
- Git Command Builder 已完成：生成新建分支、literal 路径暂存并提交、fetch 后 rebase 和非强制发布分支四类 POSIX Shell 脚本。
- ref、remote、Conventional Commit 和最多 100 个仓库内路径严格验证，全部变量做 POSIX 单引号转义；输出固定为 `git-commands.sh`，从不执行命令。
- 核心、组件与平台定向 6 文件 175 项通过；Chromium、Pixel 7、键盘/axe、网络/存储、历史/预设/工作区和生产离线均通过。
- 生产构建 245 页、117 个工具；PWA 34 条、13,492,481 字节，最大块 2,805,151 字节，模块累计增加 123,009 字节。
- Git 工作流模块治理已完成：三核心共用 UTF-8/NUL/行限制、输入计量与失败构造，公共错误、产物和 UI 行为保持不变。
- 新增模块契约锁定 11 类型、4 工作流、资源上限、固定文件名、构建器互操作、`normal` 零留存、文本端口和三工具互相关联。
- 模块核心/组件/平台注册 10 文件 209 项、桌面与 Pixel 7 主流程 6 项、键盘/axe 3 项均通过。
- 生产构建 245 页；完整 PWA 63 项通过、63 项按移动策略跳过；34 条、13,493,229 字节，最大块 2,805,507 字节，模块最终增加 123,757 字节。
- 剩余候选复评：Git 工作流文本辅助 4.00、SVG 安全查看与转换 3.55、多制式一维/二维条码 3.05。
- 新模块锁定 Conventional Commit Validator、Commit Message Builder、Git Command Builder，第三个工具后独立治理。
- 三工具共享版本 1 `GitWorkflowArtifact`、稳定字段诊断、UTF-8 字节计量和确定性文本输出。
- Conventional Commit Validator 首版解析 `<type>[scope][!]: description`、正文和 footer；区分结构错误与长度/风格警告。
- 内置类型固定为 feat、fix、docs、style、refactor、perf、test、build、ci、chore、revert；自定义类型首版后置。
- Commit Message Builder 复用同一解析器和类型目录，生成 header、可选正文、BREAKING CHANGE 与普通 footer；输出必须自校验通过。
- Git Command Builder 首版生成新建分支、暂存并提交、从远端基线更新和发布分支四类 POSIX Shell 命令；只生成文本，从不执行命令。
- 命令生成器不输出 `reset --hard`、`clean`、强制推送、凭据、令牌或内嵌远端 URL；严格验证 ref、remote 和 pathspec，并做 POSIX 单引号转义。
- 模块公共输入限制 64 KiB UTF-8、1,000 行、单行 512 字节，输出限制 128 KiB；命令最多 100 个 pathspec，提交 footer 最多 100 项。
- 三工具为 `normal`、`retention: none`；历史只在用户启用后持久化，安全预设不含 message、body、footer、branch、remote 或 pathspec 文本。
- 工作区只做内存文本输入输出；不扫描仓库、不调用 Git、不读 `.git`、不连接远端、不新增依赖、Worker、网络或服务端能力。
- 完整 Conventional Commits 自定义类型/多行 continuation、Git 配置/别名、仓库状态推断、交互式 rebase、签名、hooks 和 GitHub/GitLab 集成后置。
- PWA 以 34 条、13,369,472 字节为基线，预留 0 条和 256 KiB，目标不超过 13,631,616 字节。
- 最新复评：SVG 安全处理 3.85、归档创建/解包 3.45、多制式一维/二维条码 3.05；SVG 依托既有 XML、CSS 和图片 Worker 能力成为最高成熟候选。
- 新模块锁定 SVG Sanitizer & Viewer、SVG Formatter & Minifier、SVG Converter，第三个工具后独立治理。
- 三工具共享版本 1 SVG 分析、稳定无源值诊断、净化制品和严格 allowlist；任何预览、格式化、压缩、Data URI 或 PNG 都只消费净化结果。
- 首版拒绝 NUL、DOCTYPE、ENTITY、处理指令、非 SVG 根和畸形 XML；移除 script、foreignObject、style、事件属性、外部引用、嵌入数据、动画、filter 及未知元素/属性。
- SVG 输入最多 2 MiB、50,000 节点、200,000 属性、深度 256，文本输出 4 MiB；PNG 最长边 8,192、40 MP、25 MiB 输出和 30 秒执行上限。
- 三工具均为 `secret`、`retention: none`，无历史、预设或工作区端口；不保存文件名、原文、文本节点、URL、净化结果或 PNG 字节。
- 复用 `@xmldom/xmldom` 和现有图片 Worker，不新增依赖、网络、服务端路由或 Worker 条目；PWA 预留 0 条和 512 KiB，预计不超过 14,017,517 字节。
- SVGZ、CSS/style、外部或 data 引用、字体、滤镜、SMIL/动画、脚本、foreignObject、源保真格式化、批处理和远程抓取后置。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 风险与治理

- Validator 只判断首版语法与团队约定，不证明变更内容、issue 关联或发布语义正确。
- 命令生成结果必须在真实仓库执行前人工核对；UI 不得暗示已运行、已保存或已同步。
- 账户、云同步、托管平台 API、远端仓库操作、部署和真实用户协调不属于当前授权。

## 下一任务目标

纵向交付 SVG Sanitizer & Viewer：实现严格 XML 入口、SVG 元素/属性/IRI allowlist、无源值移除诊断、确定性 `sanitized.svg` 和 `svg-sanitization-report.json`；提供双语编辑器、文本文件导入、示例/重置、安全 `<img>` 预览、复制/下载、字段错误和零持久化，并完成全部资源边界、桌面、Pixel 7、键盘/axe、网络/存储和生产离线验收后创建单一提交。未经新授权不推送、不创建 PR、不部署。
