# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                            |
| -------- | ------------------------------------------------- |
| 状态     | 逻辑 bug 修复进行中；批次 A–B 已完成，C–D 待做    |
| 当前模块 | 跨工具维护（调度、数据、工作区、Web/编码、文件）  |
| 当前任务 | 按审计清单修复逻辑缺陷；每批验证后提交一个 commit |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target   |
| 基线提交 | `01c8866`（批次 B 之前）；开始日期 2026-11-09     |

## 本次完成

- 批次 A：Cron Vixie OR 与 `JUL/WED` 别名、闰日月份归一化、MySQL/MariaDB 反斜杠、XML/Sitemap 实体解码、JSON-LD 源码转义。
- 批次 B：
  - 草稿只在本标签页首次 hydration 恢复，其他标签页更新不再覆盖活动输入。
  - 文本交接优先于旧草稿；交接等待 `ready`；关闭覆盖确认框即放弃；待接收交接 10 分钟清理。
  - 保存工作流仅在目标接受交接后推进步骤，放弃不会提前前进。
  - `session` 执行历史改为标签页级共享存储，切换工具不丢失。
  - 删除草稿后不再被 600ms 自动保存复活。
  - 历史清空/关闭使用 generation 和起始时间守卫，执行中的任务不会写回。

## 涉及工作树

- `src/components/layout/tool-workspace-provider.tsx` 及测试。
- `src/components/layout/tool-history-provider.tsx` 及测试。
- `src/lib/workspace/history-storage.ts`。
- 批次 A 的 `src/lib/tools/{cron,date-difference,data-to-sql,data-format,seo-metadata,xml-entities}.*`。

## 验证

- 批次 B 定向组件测试：2 文件 28 项通过。
- `pnpm verify:quick`：通过（unit 252 文件 2,484 项；component 159 文件 718 项；docs:check 通过）。
- 未跑完整 Chromium/PWA：变更集中在本地状态与组件逻辑，未改路由、Worker 或离线契约。

## 风险与锁定边界

- 批次 C–D 尚未开始；P2 低风险边界项不在本次四批范围。
- 不改变工具注册、路由、PWA 集合、隐私边界或服务端默认值。
- 跨标签页删除草稿仍可能被另一标签页的自动保存重建，未纳入本批。

## 下一任务目标

- 批次 C：修复 CORS、HTTP 起始行、Cache-Control 字段级指令、颜色 HEX、Tabular 空值/Markdown/SQL、行替换、Dockerfile heredoc、Unicode 搜索、代理校验、JOSE 与 XSLT 参数类型；补定向测试。
