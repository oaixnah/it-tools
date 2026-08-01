# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                  |
| -------- | --------------------------------------- |
| 状态     | Archive Creator 已完成                  |
| 当前模块 | Archive Inspector / Creator / Extractor |
| 当前任务 | 纵向交付 Archive Entry Extractor        |
| 当前目标 | 安全选择性提取单个普通文件              |
| PWA 累计 | 34 条、13,813,679 字节；全部目标档      |
| 基线提交 | `2ed9137`（归档模块规划）               |
| 开始日期 | 2026-08-01                              |

## 已完成

- Archive Creator 公共契约包含 `ArchiveCreationFormat`、`ArchiveCreationRequest` 和 `CreatedArchive`，核心与 React 分离。
- 1–100 个普通文件支持 ZIP、USTAR TAR 与 TAR.GZ；单文件 25 MiB、总输入 100 MiB、输出 100 MiB、路径 UTF-8 1,024 字节和 60 秒上限。
- 路径必须唯一、相对且无空/`.`/`..` 段、反斜杠、NUL 或控制字符；USTAR 路径还须适配 name/prefix 字段。
- 条目按路径排序；ZIP 使用固定 Deflate/时间，TAR 使用 0644、零 UID/GID/mtime 和空所有者，固定三种下载名。
- 双语多文件导入、路径编辑、格式切换、移除/清空、字段错误、统计、取消、下载和 `secret` 零持久化完成。
- 扩展既有文件检查 Worker，不新增依赖、Worker、网络、服务端、历史、预设或工作区端口。
- 核心/组件/平台注册 5 文件 160 项、全仓 lint 与格式检查、桌面/Pixel 7 主流程、键盘/axe 和生产构建通过。
- 真实 ZIP 下载解包确认排序、路径与字节；网络/存储哨兵、双语和无历史通过；生产冷启动离线 Worker 执行通过。
- 生产构建 253 页、121 工具；文件检查 Worker 81,124 字节；PWA 34 条、13,813,679 字节，模块增加 41,650 字节。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## Extractor 锁定边界

- 公共契约包含 `ArchiveExtractionFormat`、`ArchiveExtractionRequest` 和 `ExtractedArchiveEntry`。
- 支持 ZIP、TAR、Gzip、TAR.GZ 中按稳定条目索引选择一个普通文件，固定输出 `extracted-entry.bin`。
- 归档 100 MiB、10,000 条目、单次输出 50 MiB、执行 60 秒；声明大小预检后仍校验实际输出和完整性。
- 绝对/穿越/反斜杠/NUL/控制路径、重复路径、加密、ZIP64、多磁盘、链接、设备、稀疏/扩展归档失败关闭。
- 递归/批量解包、密码、不可信源文件名下载、目录落盘和工作区二进制传递后置。

## 下一任务目标

实现 Archive Entry Extractor 的纯核心、现有 Worker 任务、双语选择工作台、注册与平台测试，连续完成桌面/Pixel 7、键盘/axe、网络/存储、生产构建、定向冷启动离线、文档和单一聚焦提交。未经新授权不推送、不创建 PR、不部署。
