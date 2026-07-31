# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                             |
| -------- | ---------------------------------- |
| 状态     | Conventional Commit Validator 完成 |
| 当前模块 | Git 工作流文本辅助                 |
| 当前任务 | Commit Message Builder             |
| 当前目标 | 结构化生成并用共享解析器自校验     |
| PWA 累计 | 34 条、13,407,182 字节；全部目标档 |
| 基线提交 | `d6dcf3b`（Git 工作流模块规划）    |
| 开始日期 | 2026-07-31                         |

## 已完成与锁定决策

- 敏感数据三工具及模块治理已完成；114 个工具均有生产冷启动离线证据。
- Conventional Commit Validator 已完成：版本 1 解析 header、正文和尾部 footer，覆盖 11 个内置类型、scope、`!` 与 BREAKING CHANGE。
- 语法/资源错误和可展示的不合规报告分离；错误与风格警告带稳定 code、path、行列，CRLF 规范化且不访问仓库。
- 核心、组件与平台定向 5 文件 159 项通过；Chromium、Pixel 7、键盘/axe、网络/存储、历史/预设/工作区和生产离线均通过。
- 生产构建 241 页、115 个工具；PWA 34 条、13,407,182 字节，最大块 2,773,982 字节，模块累计增加 37,710 字节。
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
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## 风险与治理

- Validator 只判断首版语法与团队约定，不证明变更内容、issue 关联或发布语义正确。
- 命令生成结果必须在真实仓库执行前人工核对；UI 不得暗示已运行、已保存或已同步。
- 账户、云同步、托管平台 API、远端仓库操作、部署和真实用户协调不属于当前授权。

## 下一任务目标

纵向交付 Commit Message Builder：复用内置类型目录与 Validator，完成 type/scope/description、可选 breaking 标记、正文和最多 100 项 footer 的结构化编辑，生成结果必须由共享解析器自校验为有效；补齐全部资源边界、双语示例/重置、复制/固定名下载、显式历史、排除全部用户文本的安全预设、内存工作区、桌面、Pixel 7、键盘/axe、网络/存储和生产离线验收后创建单一提交。未经新授权不推送、不创建 PR、不部署。
