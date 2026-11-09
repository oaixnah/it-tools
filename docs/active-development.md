# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                            |
| -------- | ------------------------------------------------- |
| 状态     | 逻辑 bug 修复进行中；批次 A–C 已完成，D 待做      |
| 当前模块 | 跨工具维护（调度、数据、工作区、Web/编码、文件）  |
| 当前任务 | 按审计清单修复逻辑缺陷；每批验证后提交一个 commit |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target   |
| 基线提交 | `132b1e7`（批次 C 之前）；开始日期 2026-11-09     |

## 本次完成

- 批次 A：Cron Vixie OR 与 `JUL/WED` 别名、闰日月份归一化、MySQL/MariaDB 反斜杠、XML/Sitemap 实体解码、JSON-LD 源码转义。
- 批次 B：跨标签页草稿覆盖、交接/草稿竞态、覆盖确认框挂起、工作流提前推进、session 历史、删除草稿复活、历史清空竞态。
- 批次 C：
  - CORS：`Authorization` 不被头通配符放行；简单 `Range` 视为安全头；安全方法不再强制要求 Allow-Methods。
  - HTTP 起始行支持 absolute-form 与 CONNECT authority-form。
  - Cache-Control 正确区分带字段参数的 `no-cache` / `private`。
  - 颜色 HEX 拒绝 7 位非法长度；Tabular 空数值转 null、Markdown 保留非转义反斜杠、SQL 括号字符串可往返。
  - 行替换、Dockerfile here-string、Unicode 生成名称搜索、末尾孤立代理、JOSE unprotected `crit` / `__proto__`、XSLT 参数类型全部修正。

## 涉及工作树

- 批次 A/B 的 `src/lib/tools/*`、`src/components/layout/*`、`src/lib/workspace/history-storage.ts`。
- 批次 C 的 `cors`、`http`、`cache-control`、`color`、`tabular`、`text`、`dockerfile`、`unicode`、`encoding`、`expression` 及测试。

## 验证

- 批次 C 定向 Vitest：11 文件 124 项通过。
- `pnpm verify:quick`：通过（unit 252 文件 2,498 项；component 159 文件 718 项；docs:check 通过）。
- 未跑完整 Chromium/PWA：变更集中纯逻辑与共享解析，未改路由、Worker 或离线契约。

## 风险与锁定边界

- 批次 D 尚未开始；P2 低风险边界项不在本次四批范围。
- 不改变工具注册、路由、PWA 集合、隐私边界或服务端默认值。
- 跨标签页删除草稿仍可能被另一标签页的自动保存重建，未纳入本批。

## 下一任务目标

- 批次 D：修复多成员 Gzip、压缩 trailer 校验、Extended JSON 空二进制、PDF 负旋转/水印原点、0 字节文件交接、DDL 主键类型；补定向测试并提交。
