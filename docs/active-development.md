# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                                       |
| -------- | ------------------------------------------------------------ |
| 状态     | 维护优化 P0/P1 已完成；P2-4a–d 本地切片完成                  |
| 当前模块 | 开发与维护模式优化                                           |
| 当前任务 | P2-4e staging/回滚演练（阻塞）；P0-3/P2-1/P2-2/P2-3 继续阻塞 |
| PWA 累计 | 51 条、11,805,503 字节；entries/bytes 均 target              |
| 基线提交 | `0fe74ff`（P2-4 任务起点）；代码基线 `7ff064c`               |
| 开始日期 | 2026-11-09                                                   |

> 开发与维护模式的优先级、验收和排期见[开发与维护模式优化计划](development-optimization-plan.md)。

## 本次完成

- P2-4a：全站 `Permissions-Policy`、nosniff、referrer、frame 与默认 `report-only` CSP；Turnstile 源按构建条件加入，`IT_TOOLS_CSP_MODE` 控制 report-only/enforce/off；生产 HSTS。新增 `src/lib/security/headers.ts` 与安全头 E2E。
- P2-4b：显式 `IT_TOOLS_CLIENT_IP_HEADER`/`IT_TOOLS_CLIENT_IP_HOPS` 策略；XFF 从右取可信跳数，反馈 HMAC 与 Turnstile `remoteip` 使用规范化地址；缺失/非法配置返回 503，readiness 报 `CONFIG_INVALID`。
- P2-4c：internal 路由可选 CIDR allowlist 与固定窗口限流（默认 60/min）；403/429/503 全部 `private, no-store`，不返回配置或数据库细节。
- P2-4d：迁移顺序/命名/事务/危险语句校验与 SHA-256 台账报告；`schema_migration`、dry-run、apply、baseline、advisory lock；`migrations:check` 进入 `verify:delivery` 与 PR CI。
- 文档：新增[数据库迁移台账](database-migrations.md)；更新 `.env.example`、区域运行模板、Dockerfile、README、发布索引/清单、release 技能、progress/history/优化计划。

## 涉及工作树

- `src/lib/security/`、`src/lib/database/`、`src/app/api/feedback/`、`src/app/api/internal/`、`src/lib/deployment-readiness/`、`src/lib/feedback/`。
- `next.config.ts`、`Dockerfile`、`package.json`、`.github/workflows/ci.yml`、`scripts/`、`playwright.config.ts`、`.env.example`、`deploy/`。
- `docs/database-migrations.md`、`docs/active-development.md`、`docs/development-progress.md`、`docs/development-optimization-plan.md`、`docs/release-index.md`、`docs/release-readiness-checklist.md`、`README.md`、`.opencode/skills/it-tools-release/SKILL.md`。

## 验证

- `pnpm verify:delivery` 通过：lint、format、docs、deployment、migrations、unit 248 文件 2,427 项、component 159 文件 711 项、276 页生产构建。
- `pnpm test:e2e:pwa` 通过：99 项通过、99 项按移动策略跳过；生产离线壳和 Worker 未受安全头影响。
- 安全头、反馈、JSON、颜色等定向 Chromium 通过。
- 完整 Chromium 304 通过、3 跳过、15 失败；失败均为既有 CodeMirror `.toHaveValue`/`inputValue` 断言或工具路由循环超时，非本次改动引入；Text Diff/Text Case 两条 heredoc 断言未修复，留作独立测试治理。
- `pnpm migrations:apply -- --dry-run` 列出 1–7；本机无数据库，真实 apply/baseline 与回滚演练未执行。
- `pnpm build` 后 `next-env.d.ts` 出现已知机械替换，提交前恢复。

## 风险与锁定边界

- CSP 默认 report-only；enforce、Turnstile 真实流程、反馈代理头和 PWA 违规观察需要 staging，不得把本地通过写成已启用。
- internal 限流是进程内纵深防御，不替代边缘/WAF；多实例不共享计数。
- 迁移 apply 有 advisory lock 和单迁移事务，但真实 PostgreSQL、备份恢复、回滚和区域权限未验证。
- 未改工具业务逻辑、隐私语义、资源上限、注册表、离线工具集合或服务端开关默认值。
- P0-3 需要 GitHub 权限和一次真实 PR 运行；P2-1/P2-2/P2-3 需要 GitHub API、镜像 registry 和 staging。

## 下一任务目标

推进 P2-4e：在 staging 以 `report-only` 收集 CSP 违规并验证 Turnstile/反馈代理头，再决定 `enforce`；执行迁移 dry-run、apply/baseline 和隔离库回滚演练，把脱敏证据回填到[数据库迁移台账](database-migrations.md)与[发布清单](release-readiness-checklist.md)。外部权限未到位时保持阻塞，不伪造证据。
