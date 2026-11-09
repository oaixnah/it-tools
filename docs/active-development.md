# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                           |
| -------- | ------------------------------------------------ |
| 状态     | 逻辑 bug 修复完成；A–D 四批已提交，无进行中任务  |
| 当前模块 | 跨工具维护（调度、数据、工作区、Web/编码、文件） |
| 当前任务 | 无；P2 低风险边界项待按需评估                    |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target  |
| 基线提交 | `e62976b`（批次 D 之前）；开始日期 2026-11-09    |

## 本次完成

- 批次 A：Cron Vixie OR 与 `JUL/WED` 别名、闰日月份归一化、MySQL/MariaDB 反斜杠、XML/Sitemap 实体解码、JSON-LD 源码转义。
- 批次 B：跨标签页草稿覆盖、交接/草稿竞态、覆盖确认框挂起、工作流提前推进、session 历史、删除草稿复活、历史清空竞态。
- 批次 C：CORS 三项、HTTP absolute-form/CONNECT、Cache-Control 字段级指令、颜色 HEX、Tabular 三项、行替换、Dockerfile here-string、Unicode 生成名称、末尾代理、JOSE `crit`/`__proto__`、XSLT 参数类型。
- 批次 D：
  - 多成员 Gzip 拼接并校验最后一个 member；压缩工具补 Gzip CRC/ISIZE 与 zlib Adler-32 校验。
  - Extended JSON 空 `bytes` / `messagepack-extension` 可往返。
  - PDF 负 `/Rotate` 归一化；水印使用 CropBox/MediaBox 原点。
  - 0 字节文件可正常交接。
  - MySQL/MariaDB/SQL Server 拒绝不可建键的 `text`/`json`/`binary` 主键。

## 涉及工作树

- `src/lib/tools/{cron,date-difference,data-to-sql,data-format,seo-metadata,xml-entities}.*`
- `src/components/layout/tool-workspace-provider.tsx`、`tool-history-provider.tsx`、`src/lib/workspace/history-storage.ts`
- `src/lib/tools/{cors,http,cache-control,color,tabular,text,dockerfile,unicode,encoding,expression}/*`
- `src/lib/tools/{checksums,archive-workflows,compression,serialization,pdf-pages,database-ddl}/*`、`src/lib/workspace/handoff.ts`

## 验证

- 批次 A：7 文件 139 项；批次 B：2 文件 28 项；批次 C：11 文件 124 项；批次 D：8 文件 76 项。
- 最终 `pnpm verify:quick`：通过（unit 253 文件 2,507 项；component 159 文件 718 项；docs:check 通过）。
- 四批均跑 `pnpm lint` 与 `pnpm format:check`。
- 未跑完整 Chromium/PWA/生产构建：无路由、Worker、离线清单或公共契约变更。

## 风险与锁定边界

- P2 低风险边界项未纳入：OTP 冒号、Base64 填充位、Cron 参考时刻宽松解析、TOML 日期、CSV 公式负数、ZIP EOCD、Protobuf 空消息、Compose 插值卷、Punycode 孤立代理、PAX size、下载 revoke 时机、E2EE 同步快照等。
- 跨标签页删除草稿仍可能被另一标签页自动保存重建。
- 文件检查器按设计只读 Gzip 头尾、不解压内容；多成员 Gzip 的 listing 仍只显示最后一个 member 的 ISIZE。
- 不改变工具注册、路由、PWA 集合、隐私边界或服务端默认值。

## 下一任务目标

- 按产品价值评估 P2 清单；或启动新的工具/模块交付。
