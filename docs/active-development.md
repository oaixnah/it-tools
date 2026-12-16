# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                           |
| -------- | -------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-04 共享内核与跨层去耦完成并等待 PR 审查；无阻塞             |
| 当前模块 | 全仓框架层（非工具模块）                                                         |
| 当前任务 | WP-04 已完成本地验证并准备 PR；下一交付 WP-05 服务端平台内核                     |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成） |
| 基线提交 | `main` `9dc25b7`（2026-12-16）；短期分支 `refactor/wp-04-shared-kernel`          |

## 本次完成

- 新增最小 L0 共享内核 `src/lib/shared/`：`result.ts`（共享结果与错误码类型）、`id.ts`（UUID 严格校验）、`bytes.ts`（UTF-8 字节计数）、`ip.ts`（IPv4/IPv6、CIDR、掩码与范围纯原语）、`json.ts`（解析、排序、修复与五类 JSON 变换纯原语）、`tool-slugs.ts`（读取只读生成 slug 数据并做成员校验）及对应单元测试。
- `src/lib/tools/ip-address/{types,transform}.ts`、`src/lib/tools/data-format/{types,transform}.ts` 与 `src/lib/pro/contracts.ts` 保留同名导出兼容门面；纯原语迁入 L0，工具原有错误信息、路径、边界和输出保持不变。
- `src/lib/security/{client-ip,internal-access}.ts`、`src/lib/automation-api/{contracts,service}.ts`、`src/lib/feedback/{types,validation}.ts` 改用共享原语与只读 slug 数据，移除服务端/安全模块对工具实现与注册表的反向依赖。
- 删除 `config/architecture-rules.json` 中对应 5 条 WP-04 `server-no-tools-or-ui` 存量例外；架构检查通过，保留 44 条其他工作包例外。
- 未改 IP/JSON 算法、错误信息、边界、工具行为、文案、隐私策略、离线集合或运行时依赖；未引入校验库。

## 涉及工作树

- 新增：`src/lib/shared/{result,id,bytes,ip,json,tool-slugs}.ts` 及 `{id,bytes,ip,json,tool-slugs}.test.ts`。
- 修改：`src/lib/pro/contracts.ts`、`src/lib/tools/ip-address/{types,transform}.ts`、`src/lib/tools/data-format/{types,transform}.ts`、`src/lib/feedback/{types,validation}.ts`、`src/lib/security/{client-ip,internal-access}.ts`、`src/lib/automation-api/{contracts,service}.ts`、`config/architecture-rules.json`、本交接与进度/历史文档。
- 无依赖锁文件改动；`next-env.d.ts` 构建生成的机械替换不提交。

## 验证

- 已通过：`pnpm verify:delivery`（lint、format:check、architecture:check、unit/component、docs:check、deployment:check、migrations:check、生产构建与 PWA 预算报告）、`pnpm test:unit`、`pnpm lint`。
- 定向共享与受影响模块测试全部通过；架构检查保留 44 条其他工作包遗留例外。
- 生产构建 PWA 报告 entries/bytes 均为 target；当前数值只读 `.next/pwa-budget-report.json`。
- 待远端确认：PR 必需检查 `quality`、`image (global)`、`image (cn)` 与仓库所有者合并确认。
- 未运行完整 PWA/浏览器套件：本工作包未改用户流程、离线集合或缓存策略，PWA 仅以生产构建报告核对预算。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- 共享内核保持最小且纯：仅收两个以上上层共享且无 React/Next/DOM/Node IO/业务策略的原语；不得把工具业务算法搬入 L0。
- 原工具模块与 `pro/contracts.ts` 的同名重导出至少保留一个发布周期，保持既有导入路径行为不变；不得改变错误信息、边界或输出。
- `src/lib/shared/generated/tool-slugs.json` 只读生成数据由 WP-03 目录校验维护，反馈验证继续与其同步；不新增第二份手工 slug 清单。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外。
- PWA 预算与部署策略不变：不调阈值、不删离线工具、不把单工具 P2 修复混入框架工作包。

## 下一任务目标

- 待 WP-04 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支实施 WP-05 服务端平台内核：新增 `src/lib/server/**`，收敛 6 份 `http.ts`、23 个 API 路由的请求/响应/Origin/会话/限流与单例逻辑，保留既有状态码、响应头、Origin 策略、限流参数与测试重置钩子；验证 `pnpm test:unit`、`pnpm build`、`pnpm deployment:check`、`pnpm migrations:check`、`pnpm verify:delivery`、`pnpm architecture:check`。
