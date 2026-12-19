# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                                             |
| -------- | ---------------------------------------------------------------------------------- |
| 状态     | 框架层重构进行中：WP-11 i18n 所有权集中收口分段完成本地实现与验证并准备 PR；无阻塞 |
| 当前模块 | WP-11 收口：布局语言路由单源、内联双语所有权守卫与 config 契约测试                 |
| 当前任务 | 本分段已完成本地实现与验证；提交、推送并创建 PR，等待必需检查与仓库所有者确认合并  |
| PWA 累计 | entries/bytes 均为 target；当前值只读 `.next/pwa-budget-report.json`（构建生成）   |
| 基线提交 | `main` `8c85a01`（2026-12-20）；短期分支 `refactor/wp-11-inline-copy-closeout`     |

## 目标与验收

- 目标：收口 WP-11，将布局语言路由映射迁入 i18n config，并把旧内联双语扫描升级为只允许批准声明数据的内联本地化所有权守卫；所有用户可见文案、DOM、路由、cookie、元数据/SEO 与行为逐字不变。
- 验收：`src/lib/i18n/config.ts` 导出精确 `localeRoutePaths`（`zh: "/zh"`、`en: "/en"`）并由布局 metadata 使用；`config.test.ts` 锁定路径值与 locale 键顺序；`bilingual-consistency.test.ts` 仅允许 `src/lib/tools/catalog/**` 与 `src/lib/i18n/config.ts` 的内联字面双语声明并继续校验非空与 en 无中文，其他非 owned 源出现内联本地化字面量即失败，动态 bundle 包装允许，负向测试证明守卫有效；中文-only UI AST 扫描保留；WP-11 标记完成，下一交付 WP-13。

## 本次完成

- `src/lib/i18n/config.ts` 新增 `localeRoutePaths` 单源；`src/app/[locale]/layout.tsx` 删除内联 `alternates.languages` 字面对象并改读单源，metadata 输出不变；新增 `src/lib/i18n/config.test.ts`。
- `src/lib/i18n/bilingual-consistency.test.ts` 将旧内联双语完整性扫描升级为批准数据源所有权守卫，保留批准 catalog/config 声明的 zh/en 非空与 en 无中文/列表检查，拒绝其他非 owned 内联字面双语文案，允许从 owned bundle 动态构造的包装对象；新增负向与畸形声明测试，保留中文-only UI 守卫。
- 临时 AST 盘点确认除批准 catalog 声明与 config 路由路径外，非 owned 源已无内联双语字面量；示例输入与非文案 locale 逻辑保留。

## 涉及工作树

- 新增：`src/lib/i18n/config.test.ts`。
- 修改：`src/lib/i18n/config.ts`、`src/app/[locale]/layout.tsx`、`src/lib/i18n/bilingual-consistency.test.ts`、`docs/development-progress.md`、本交接与[开发历史归档](development-history.md)。
- 无依赖锁文件改动；用户持有的 `AGENTS.md` 18 行受管块改动原样保留，不提交。

## 验证

- 已完成：Prettier 格式化、`pnpm i18n:check`、`pnpm verify:quick`（lint、format、architecture、unit/component 与 docs）、`pnpm registry:check`、CI 测试环境 `pnpm build`（随后单独恢复 `next-env.d.ts`；PWA 报告只读 `.next/pwa-budget-report.json`，entries/bytes 均保持 target）、生产 Chromium 定向 E2E（元数据本地化）与构建产物语言 alternates 检查；`docs:check` 与 `format:check` 在本交接更新后复跑通过。
- 收口：等待 PR 必需检查 `quality`、`image (global)`、`image (cn)` 全绿与仓库所有者合并确认；确认合并后从 `main` 新建短期分支进入 WP-13。

## 风险与锁定边界

- 发布仍为候选 No-Go：真实双区域晋级、供应链、人工无障碍/隐私与 5–8 名目标开发者试用未完成。
- WP-11 已收口：后续 UI/工具文案必须进入 L2 bundle；仅 catalog 数据与 i18n config 语言路由是批准的内联本地化数据源；不得弱化所有权守卫或中文 UI 扫描。
- 既有文案、语言列表、cookie、路由、元数据/SEO 输出、PWA manifest/离线输出、隐私与部署策略均为行为保持契约；后续工作包不得改用户可见行为。
- 架构白名单只减不增；不得删检查、放宽规则或新增无 ADR 例外；不把单工具 P2 修复混入框架工作包。
- 既有数据库连接检查键盘无障碍 E2E 失败为 `main` 基线可复现问题，后续需作为独立单工具缺陷评估，不混入 WP-11。

## 下一任务目标

- 待本 PR 必需检查全绿且仓库所有者确认合并后，从 `main` 新建短期分支推进 WP-13 Sync 所有权收敛：按计划刻画同步面板状态，抽取无头 controller 与显式端口契约，保持 E2EE、密钥、密文格式、网络协议、API、存储 schema 与用户可见流程不变，随后进入 WP-14 治理声明化与契约测试标准化。
