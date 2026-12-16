# ADR-0005：全仓分层架构与依赖边界

> 状态：已接受 | 决策日期：2026-12-16 | 最后更新：2026-12-16 | 决策者：产品负责人 / 维护者
>
> 实施状态：WP-01 已实现可执行边界检查；存量例外由后续工作包逐步移除（截至 2026-12-16）。
>
> 关联：[ADR 索引](README.md) · [架构规则配置](../../config/architecture-rules.json) · [架构边界检查脚本](../../scripts/check-architecture.mjs) · [当前开发交接](../active-development.md)

## 背景

仓库同时承载 128 个本地工具、离线工作区与 PWA 外壳以及账号、同步、Automation API 和 Team 等服务端能力。框架层存在单点集中与重复：大型注册表和工作区 Provider 混合目录数据与组合逻辑，Worker 入口反向依赖 feature 层，多个服务端模块直接导入工具实现或工具注册表，构建与治理脚本依赖具体实现细节。继续添加工具或平台能力前，需要先固定依赖方向和可执行的边界守卫，避免耦合继续扩大。

本次决策只约束整体框架和依赖方向，不调整具体工具模块功能、产品行为、文案、隐私策略、离线集合、PWA 预算、部署策略或安全策略。各工作包行为保持、可独立验证和回退。

## 决策：五层职责与依赖方向

| 层                  | 路径                                                                                                                                                                                                                                  | 职责                                                                                                                            | 允许依赖                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| L0 共享内核（新增） | `src/lib/shared/**`                                                                                                                                                                                                                   | 纯 TypeScript 原语和生成数据：标识、字节、编码校验、IP 解析、JSON 变换、只读 slug 清单；无 React、Next、DOM、Node IO 或业务策略 | 无                                                                         |
| L1 领域逻辑         | `src/lib/tools/<domain>/**`、`src/lib/pro/**`、`src/lib/database/**`                                                                                                                                                                  | 纯变换、类型、Worker 负载协议、领域契约                                                                                         | L0                                                                         |
| L2 框架能力         | `src/lib/tools/{catalog,registry,search,privacy-copy,icons,launcher-groups}/`、`src/lib/workspace/**`、`src/lib/workers/**`、`src/lib/i18n/**`、`src/lib/pwa/**`、`src/lib/server/**`（新增）                                         | 目录与派生索引、工作区存储与跨标签页传输、Worker 运行时与清单、词典所有权、PWA 计划与预算、HTTP/会话/限流/单例平台内核          | L0、L1                                                                     |
| L3 功能与组合       | `src/features/tools/<slug>/**`、`src/features/workflows/**`、`src/components/layout/**`；服务端业务模块 `src/lib/{auth,billing,team-spaces,automation-api,account-lifecycle,feedback,deployment-readiness,workflow-sync,security}/**` | 工具 UI、Provider 与组合、服务端领域规则与仓储                                                                                  | 下层；服务端域只允许 L0、`src/lib/server/**` 和其他服务端域，禁止工具与 UI |
| L4 入口与交付       | `src/app/**`、`src/workers/**`、`scripts/**`、`e2e/**`、`config/**`、`docs/**`、`.github/**`                                                                                                                                          | 路由、Worker 入口、构建与证据脚本、文档                                                                                         | 全部下层                                                                   |

依赖只能指向本层或更低层。当前由[架构规则配置](../../config/architecture-rules.json)声明并[检查脚本](../../scripts/check-architecture.mjs)在 `architecture:check` 执行以下硬规则：

1. `src/lib/**` 运行代码不得导入 `src/features/**`、`src/components/**`、`src/app/**` 或 `src/workers/**`；测试文件对 UI/路由/渲染器的导入必须逐条列入例外白名单。
2. 服务端平台内核与业务域不得导入 `src/lib/tools/**`、UI、应用路由或 Worker 入口；跨端原语下沉到 `src/lib/shared/**`，工具 slug 使用目录生成的只读数据。
3. `src/workers/**` 只允许导入 `src/lib/workers/**`、`src/lib/shared/**`、`src/lib/tools/**` 的纯逻辑与协议以及同目录入口；当前对 `src/features/**` 的导入是待 WP-06 迁移的存量例外。
4. `src/features/**` 与 `src/components/**` 不得导入 `src/app/**`、`src/workers/**` 或 `scripts/**`。
5. `scripts/**` 只消费声明、契约和证据模块，不得导入工具实现、UI、应用路由或 Worker 入口。

## 关键边界决定

- 共享内核保持最小，只接收两个以上上层共享且纯的原语；原工具模块在迁移期保留同名重导出，移除重复服务端依赖。
- 工具目录与注册表分离：目录拥有声明式数据，注册表保留查询与兼容门面；`src/lib/tools/registry.ts` 路径继续存在，以维持文档指标检查。
- Worker 运行时中立化：`src/lib/workers/**` 拥有信封协议、超时与取消、handler 注册和清单；具体负载协议留在 L1 领域。
- 工作区核心与 React Provider 分离：`src/lib/workspace/**` 拥有存储原语、会话回退和跨标签页传输，Provider 负责编排与兼容门面。
- 服务端平台内核：`src/lib/server/**` 拥有请求体读取、Origin 校验、响应与错误映射、会话、限流和 `globalThis` 单例工厂；业务 `http.ts` 退化为薄包装。
- 配置单一来源：区域、供应商、开关以 `config/` 与运行时契约之一为源，派生示例、脚本和工作流环境键由检查器校验。
- PWA 预算读取路径不变：`config/pwa-budget.json` 与 `.next/pwa-budget-report.json` 仍是唯一读取处。

## 存量例外规则

- [架构规则配置](../../config/architecture-rules.json)的 `exceptions` 逐条记录 `rule`、`from`、`to`、`owner` 与理由；与现有导入边精确匹配，不接受宽泛目录通配。
- 白名单只减不增：每个条目注明负责移除它的工作包。既有条目失效或对应导入被移除时，`architecture:check` 会报告过期例外并失败，强制同步删减。
- 新增例外必须先新增 ADR 并记录理由，不得以降级规则、放宽匹配或删除检查替代修复。
- 规则误报应修正规则本身，且必须保持对所有既有存量的精确覆盖。

## 后果

- 工具、服务端与 Worker 的跨层导入将在 `verify:quick` 和 PR `quality` 检查中即时失败，阻止框架耦合继续累积。
- 后续工作包按责任包清理例外：WP-04 清理服务端导入工具实现，WP-05 清理路由测试边界，WP-06 清理 Worker 对 feature 层的导入，WP-03/WP-14 收口注册表测试。
- 本次不修改生产代码、不新增依赖、不改必需检查名；产品行为、隐私、离线与部署策略保持不变。
