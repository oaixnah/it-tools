# 当前开发交接

> 本页是短任务检查点的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目       | 当前值                                             |
| ---------- | -------------------------------------------------- |
| 状态       | 已完成；验证通过后随本页自动提交                   |
| 当前目标   | 建立第 44 个工具 Unix 时间转换的纯 TypeScript 核心 |
| 当前检查点 | 契约与核心逻辑                                     |
| 开始基准   | `e7bc83a`；开发流程治理已提交且工作树干净          |
| 开始日期   | 2026-07-22（Asia/Shanghai）                        |

## 成功标准

- 显式转换 Unix 秒/毫秒、严格 RFC 3339 和 IMF-fixdate，不猜测单位或本地时区。
- 精确处理毫秒、负时间、日历和偏移，并统一输出 Unix、UTC ISO 与 HTTP-date。
- 核心保持纯同步、无状态、无 Worker，定向单元测试和检查点质量门槛通过。

## 范围与决定

- 范围内：`src/lib/tools/unix-time/` 的公开类型、转换逻辑和单元测试。
- 范围外：React、注册表、路由、分类、工作区、PWA、进度与历史归档。
- Unix 秒允许最多三位小数，毫秒必须为整数；内部用 BigInt 精确归一化。
- 日期只接受带明确 offset 的 RFC 3339 或严格 IMF-fixdate；拒绝无时区、`-00:00`、闰秒、`24:00` 和宽松浏览器格式。
- 输入上限 128 字符并限制在 JavaScript Date 范围；非整秒输出 HTTP-date 时给出精度损失警告。
- 微秒、纳秒、任意 IANA 时区和浏览器本地展示后置。

## 已完成

- 新增 `UnixTimeRequest`、`UnixTimeResult`、单位、来源格式、精度和警告契约。
- 新增 `convertUnixTime`，覆盖精确 Unix 解析、自校验日历/offset、UTC 规范化和结构化错误。
- 新增 22 项单元测试，覆盖 epoch、负数、毫秒、offset、闰日、HTTP-date 和失败边界。

## 当前检查点文件

- `src/lib/tools/unix-time/types.ts`。
- `src/lib/tools/unix-time/transform.ts`。
- `src/lib/tools/unix-time/transform.test.ts`。
- `docs/active-development.md`。

## 验证

- 定向 unit：1 个文件、22 项通过。
- `pnpm lint`：通过。
- `pnpm format:check`：通过。
- `pnpm build`：通过；95 个静态页面，118 条 PWA 预缓存。
- `git diff --check`：通过。

## 剩余工作与风险

- 核心尚未注册或暴露给用户，因此不更新长期进度和历史归档。
- UI 集成新增双语离线路由后预计达到 PWA 硬上限 120/120；不得顺带新增工具或重构。

## 下一任务目标

从本检查点提交启动 Unix 时间转换 UI 与平台集成：新增日期/数字分类、双语工作台、注册表与 renderer 接入、组件测试、定向 Chromium 验收，并验证 120 条 PWA 硬预算。
