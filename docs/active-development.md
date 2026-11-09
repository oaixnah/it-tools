# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                            |
| -------- | ------------------------------------------------- |
| 状态     | 逻辑 bug 修复进行中；批次 A 已完成，B–D 待做      |
| 当前模块 | 跨工具维护（调度、数据格式、SEO、SQL、工作区）    |
| 当前任务 | 按审计清单修复逻辑缺陷；每批验证后提交一个 commit |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target   |
| 基线提交 | `d3cecdd`（批次 A 之前）；开始日期 2026-11-09     |

## 本次完成

- 批次 A：
  - Cron 日字段按源码是否为精确 `*` 判断 Vixie OR；`JUL`/`WED` 别名不再被 L/W 过滤器误杀。
  - 日期差/年龄在闰日生日跨到后续闰年 2 月 28 日时不再输出 `months: 12`。
  - MySQL/MariaDB 字符串字面量转义反斜杠。
  - `data-format` 与 Sitemap 解析后安全解码 XML 命名实体及数字字符引用，格式化只转义一次。
  - JSON-LD 生成源码将 `<`、U+2028/U+2029 转义，避免 `</script>` 提前闭合。

## 涉及工作树

- `src/lib/tools/cron/*`、`date-difference/*`、`data-to-sql/*`、`data-format/*`。
- `src/lib/tools/seo-metadata/{sitemap,json-ld}.*`。
- 新增 `src/lib/tools/xml-entities.ts` 及测试。

## 验证

- 定向 Vitest：7 文件 139 项通过。
- `pnpm lint`、`pnpm format:check`：通过。
- `pnpm verify:quick`：通过（unit 252 文件 2,484 项；component 159 文件 711 项；docs:check 通过）。
- 未跑 `build`/PWA：本批仅纯逻辑与共享解析变更，无路由、Worker 或离线契约变化。

## 风险与锁定边界

- 批次 B–D 尚未开始；P2 低风险边界项不在本次四批范围。
- 不改变工具注册、路由、PWA 集合、隐私边界或服务端默认值。
- 每批仍按测试先行、定向验证和单一 Conventional Commit 收口。

## 下一任务目标

- 批次 B：修复跨标签页草稿覆盖、文件/文本交接与草稿 hydration 竞态、覆盖确认框挂起、工作流提前推进、session 历史丢失、删除草稿复活和历史清空竞态；补组件测试与定向 Chromium。
