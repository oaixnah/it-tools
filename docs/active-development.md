# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                  |
| -------- | --------------------------------------- |
| 状态     | 本地归档工作流模块已锁定                |
| 当前模块 | Archive Inspector / Creator / Extractor |
| 当前任务 | 纵向交付 Archive Creator                |
| 当前目标 | 确定性创建 ZIP、TAR 与 TAR.GZ           |
| PWA 累计 | 34 条、13,772,029 字节；全部目标档      |
| 基线提交 | `7e2b212`（SVG 模块治理）               |
| 开始日期 | 2026-07-31                              |

## 模块锁定决策

- 候选评分为本地归档工作流 4.25、扩展结构化二维码 3.85、多制式条码 3.05；产品证据均为假设。
- 模块包含既有 Archive Inspector、新增 Archive Creator 与 Archive Entry Extractor；两个新工具后执行三工具治理。
- 复用现有 `fflate`、ZIP/TAR/Gzip 结构检查和文件检查 Worker；不新增依赖、Worker、网络或服务端能力。
- 三工具均为 `secret`、`retention: none`，无草稿、历史、预设或工作区端口，不保存文件名、路径、字节、选择或结果。
- Creator 支持 ZIP、TAR、TAR.GZ；1–100 个普通文件，单文件 25 MiB、总计 100 MiB、输出 100 MiB、路径 UTF-8 1,024 字节、执行 60 秒。
- Creator 拒绝重复/绝对/穿越/反斜杠/NUL/控制字符路径；固定时间、权限和所有者元数据，固定输出 `archive.zip`、`archive.tar`、`archive.tar.gz`。
- Extractor 支持 ZIP、TAR、Gzip、TAR.GZ 单个普通文件；归档 100 MiB、10,000 条目、输出 50 MiB、执行 60 秒，固定 `extracted-entry.bin`。
- 加密、ZIP64、多磁盘、链接、设备、稀疏/扩展归档、递归/批量解包、密码和源文件名下载后置或拒绝。
- PWA 以 34 条、13,772,029 字节为基线，模块不增条目并预留 512 KiB，上限 14,296,317 字节。
- 未跟踪的 `ravel-api-example.txt` 保持未读取、未修改、未暂存。

## Archive Creator 成功标准

- 公共契约包含 `ArchiveCreationFormat`、`ArchiveCreationRequest` 和 `CreatedArchive`；核心与 React 分离。
- ZIP/TAR/TAR.GZ 确定性输出可被独立解析回读，路径与元数据符合锁定边界，全部资源上限失败关闭。
- 双语多文件导入、格式切换、移除/清空、字段错误、统计、取消、固定名下载和零持久化完成。
- 注册为本地 `secret`，无历史/预设/工作区端口，与 Inspector/Extractor 关联；扩展同一文件检查 Worker 协议。
- 受影响 Vitest/组件、lint、格式、Chromium、Pixel 7、键盘/axe、网络/存储、生产构建和定向冷启动离线通过。
- 更新进度、历史和本交接后创建单一 `feat: add deterministic local archive creator` 提交。

## 下一任务目标

实现 Archive Creator 的契约、纯核心、现有 Worker 任务、双语工作台、注册与平台测试，连续完成定向验收、文档和聚焦提交。未经新授权不推送、不创建 PR、不部署。
