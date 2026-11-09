# 开发与维护模式优化计划

> 状态：进行中（P0-0/P0-1/P0-2/P0-3/P0-4/P1-1/P1-2a/P1-2b/P1-2c/P1-3/P1-4/P2-1/P2-2a/P2-3/P2-4a/P2-4b/P2-4c/P2-4d/P2-4e 已完成；P0-3e/P2-1 真实远端证据/P2-2b/P2-4f 阻塞） | 创建：2026-11-08 | 基线：`7ff064c` | 负责人：维护者
>
> 目标：在不改业务逻辑、不降低隐私/离线/质量边界的前提下，降低维护成本、消除文档漂移、统一验证入口，并把发布证据从「自报」升级为「可复核」。
>
> 关联：[AGENTS.md](../AGENTS.md)、[当前开发交接](active-development.md)、[开发进度](development-progress.md)、`.opencode/skills/`。

## 1. 现状判断

### 优势

- 事实源已分层：交接、当前进度、长期蓝图、历史归档各有明确角色。
- 验证分层：单工具定向、模块治理、PR CI、完整浏览器/PWA、发布候选逐级升级。
- 隐私优先：工具默认本地处理；服务端只承载用户主动提交或加密后的数据。
- PWA 预算有单一配置源、构建报告和 target/warning/hard 三级。
- 双区域失败关闭：`global` 与 `cn` 独立配置，`cn` 不借用境外供应商。

### 主要问题

| 问题             | 证据                                                                  | 影响                                |
| ---------------- | --------------------------------------------------------------------- | ----------------------------------- |
| 文档编年史膨胀   | `development-progress.md` 505 行，其中「当前路线」约 220 行逐工具流水 | 新维护者难以判断当前事实            |
| 指标手抄漂移     | progress 的 PWA 字节数曾与 `.next/pwa-budget-report.json` 不一致      | 文档可信度下降                      |
| 验证入口碎片化   | 本地完整链路需手跑 9+ 命令；无聚合脚本                                | 易漏步骤，本地与 CI 理解不一致      |
| CI 证据语义偏弱  | PR Chromium E2E 使用开发服务器；候选报告与 PR 合并 SHA 不一致         | 开发态结果可能被误读为生产/候选证据 |
| 工具注册靠人工   | `registry.ts` 7,590 行、128 工具；Worker 入口已自动发现               | 其余注册点由派生校验兜底            |
| 发布证据不可闭环 | `verify-external` 只校验自报 JSON；真实证据需外部权限                 | 本机无法完成 Go/No-Go，易产生假阳性 |
| 安全基线待补     | 无全局 CSP；反馈限流信任转发头；`internal` 仅 Bearer；迁移无 runner   | 公开发布前需要收口                  |

### 明确不做

- 不重写业务逻辑，不改变工具隐私语义、资源上限或离线工具集合。
- 不降低现有测试/构建门槛来换取速度。
- 不把本地通过、自报 JSON 或内部演练表述为公开发布/用户验证。
- 不新增无人维护的长期文档；计划完成后归档到 `development-history.md`。

## 2. 目标与验收

| 目标               | 验收标准                                                                 | 证据                         |
| ------------------ | ------------------------------------------------------------------------ | ---------------------------- |
| 单一验证入口       | `verify:quick`/`verify:delivery`/`verify:module`/`verify:release` 可运行 | 脚本、`--dry-run`、一次实跑  |
| 文档只保留当前事实 | `development-progress.md` ≤200 行；无逐工具流水；指标来自生成报告        | diff、行数、报告字段         |
| 工具注册一致性     | 新增工具只需改清单/feature/lib/worker，检查能发现遗漏                    | 一致性测试、一个新工具演练   |
| 本地/CI 语义一致   | 关键 E2E 打生产构建；候选证据绑定 PR 头 SHA                              | workflow diff、一次 PR 运行  |
| 发布证据可复核     | `verify-external` 能拒绝伪造/缺失的 run ID、分支保护和区域证据           | 负向测试、证据包             |
| 安全基线可发布     | CSP、受控代理 IP、internal ACL/限流、迁移台账有测试或演练                | 安全测试、预检报告、回滚演练 |
| 维护节奏可执行     | 每周巡检、每月依赖/预算复盘、每模块治理、每季度发布复核                  | 巡检记录、PWA 趋势、发布结论 |

## 3. 执行原则

1. **先自动化确定性检查，再保留人工判断。** 能由脚本证明的不要写进散文。
2. **一个任务一个交付单元。** 计划项按 P0/P1/P2 串行推进，每项独立验证、独立提交。
3. **先快照后清理。** 文档清理只移动内容，不删除历史；历史数字标注为当时快照。
4. **小步可回退。** 优先 manifest/测试约束，不急于 codegen；CI 改动先在 PR 验证。
5. **不制造新债。** 新增规则必须指定唯一事实源；新增指标必须来自生成物或命令。
6. **发布仍由人签署。** 自动化最多输出 `eligible-for-final-manual-go-no-go`。

## 4. 优先级总览

| 优先级 | 主题           | 目标                                        | 预计    |
| ------ | -------------- | ------------------------------------------- | ------- |
| P0     | 止血与基线     | 聚合验证、文档快照化、CI 证据对齐、基线冻结 | 2–3 天  |
| P1     | 工具交付可扩展 | 注册一致性、共享 UI、文档合并、安全基线     | 5–8 天  |
| P2     | 发布与长期维护 | 证据自动化、PWA 趋势、依赖/维护节奏         | 5–10 天 |

## 5. 分阶段计划

### Phase 0：基线冻结（0.5 天）

| ID    | 动作                                                             | 验收                       |
| ----- | ---------------------------------------------------------------- | -------------------------- |
| P0-0  | 记录 `7ff064c` 的 lint、format、unit、component、build、PWA 结果 | 证据写入本计划「基线记录」 |
| P0-0a | 确认工作树只有已知用户改动；未跟踪文件不读取、不暂存             | `git status` 截图/记录     |
| P0-0b | 指定各项负责人和首个迭代窗口                                     | 本计划跟踪表填负责人       |

### Phase 1：止血与验证入口（2–3 天）

| ID   | 动作                                                             | 主要文件                                  | 验收                                           |
| ---- | ---------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| P0-1 | 新增 `scripts/verify-local.mjs` 与四个 `verify:*` 脚本           | `scripts/`、`package.json`                | `--help`、`--dry-run`、`verify:quick` 通过     |
| P0-2 | 把 progress 的逐工具叙事移到 history，保留当前快照               | `docs/development-progress.md`、`history` | progress ≤200 行；无重复规则；指标引用生成报告 |
| P0-3 | CI 对齐：候选检出 PR 头 SHA；关键 E2E 前显式构建；加 concurrency | `.github/workflows/`                      | workflow diff；一次 PR 运行；artifact 可追溯   |
| P0-4 | 把「当前指标只从 registry/构建报告读取」写进检查脚本或文档校验   | `AGENTS.md` 或 `scripts/`                 | 新规则可执行；不再手抄数字                     |

`verify:*` 建议语义：

- `verify:quick`：lint + format:check + unit + component。
- `verify:delivery`：quick + deployment:check + build。
- `verify:module`：delivery + 完整 PWA + 关键移动端（或由参数指定）。
- `verify:release`：module + release:report（要求干净树；失败时明确提示）。

### Phase 2：工具交付可扩展（5–8 天）

| ID   | 动作                                                                              | 主要文件                                                                      | 验收                                                |
| ---- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------- |
| P1-1 | 建立单一工具清单（或先建立派生校验），覆盖 registry/renderer/icon/worker/测试期望 | `src/lib/tools/`、`src/features/tools/`、`src/components/layout/`、`scripts/` | 新增工具只需改清单+feature/lib/worker；遗漏可被发现 |
| P1-2 | 抽取共享 copy/download/result/error 逻辑；统一结果快照                            | `src/features/tools/`、`src/components/`                                      | 重复实现减少；行为不变；组件测试通过                |
| P1-3 | 每工具消息目录或至少双语完整性检查                                                | `src/features/tools/`、`src/lib/i18n/`                                        | 新工具 zh/en 均完整；无只写中文的入口               |
| P1-4 | 文档合并：发布文档收敛为一个索引；Pro/区域文档改为 dated ADR                      | `docs/`、`README.md`                                                          | 文档角色不重叠；链接有效；规则只留一处              |

### Phase 3：发布证据与安全基线（5–10 天，可与 Phase 2 并行）

| ID   | 动作                                                                                         | 主要文件                                                                                             | 验收                                          |
| ---- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| P2-1 | `verify-external` 增加 GitHub API/run ID/分支保护校验；拒绝伪造链接                          | `scripts/verify-external-release-evidence.mjs`、`docs/external-release-evidence.md`                  | 负向测试：假 run ID/缺保护/错 SHA 均失败      |
| P2-2 | 区域容器推不可变 digest，补 SBOM/漏洞扫描/签名（本地骨架 P2-2a 已完成；真实证据 P2-2b 阻塞） | `.github/workflows/regional-container.yml`、`.github/workflows/regional-supply-chain.yml`、`deploy/` | 镜像 digest 可追溯；扫描结果进 artifact       |
| P2-3 | 统一 CI localhost 与真实 HTTPS origin 的 smoke 语义                                          | `scripts/`、`config/deployment-regions.json`                                                         | 同一 plan 可被 staging smoke 消费；不混用证据 |
| P2-4 | 安全收口：全局 CSP/Permissions-Policy、受控代理 IP、internal ACL/限流、迁移台账              | `next.config.ts`、`src/lib/feedback/`、`src/app/api/internal/`、`migrations/`                        | 安全测试；预检报告；回滚演练记录              |

### Phase 4：长期维护节奏（持续）

| 频率   | 动作                                                           | 产物                            |
| ------ | -------------------------------------------------------------- | ------------------------------- |
| 每周   | 运行 `it-tools-maintenance` 巡检：状态、文档、PWA 报告、验证链 | 一页巡检记录（不写进 progress） |
| 每月   | 依赖与安全复盘、PWA 条目/字节趋势、失败测试/跳过项审查         | 月度摘要（归档到 history）      |
| 每模块 | 3–5 工具后的模块治理：PWA、bundle、registry、共享代码、移动端  | 模块治理提交                    |
| 每季度 | 发布就绪复核：CI、分支保护、区域、人工无障碍/隐私、试用        | Go/No-Go 记录                   |

## 6. 排期与依赖

```text
第 1 周：P0-0 → P0-1 → P0-2 → P0-3 → P0-4；P0-3e 真实 PR 运行需要 GitHub 权限
第 2 周：P1-1 → P1-2；P2-1/P2-2 由有权限的环境并行启动
第 3 周：P1-3 → P1-4；P2-3/P2-4
第 4 周：回归、文档收口、计划归档；决定是否进入公开发布准备
```

依赖关系：

- P0-1 是 P0-3、Phase 2 的验证基础。
- P1-1 依赖 P0-1 的一致检查入口。
- P2-1/P2-2 依赖真实 GitHub 权限、容器 registry 和 staging 域名；无权限时保持阻塞，不伪造证据。
- P2-4 的 CSP 需要 staging 验证 Turnstile/反馈流程，避免直接在生产试验。

## 7. 风险与回退

| 风险                        | 缓解                                                         |
| --------------------------- | ------------------------------------------------------------ |
| 文档清理丢失历史细节        | 只移动不删除；history append-only；用 git 追溯               |
| `verify:local` 变成慢速全量 | 四档模式；默认只跑 quick；完整档显式调用                     |
| 单一清单/codegen 过度设计   | 先做派生校验，稳定后再生成；保持 feature/lib 可手写          |
| CI 改动拖慢 PR              | PR 保持 lint/format/coverage/build/Chromium；全矩阵留在 main |
| CSP 或代理改造破坏反馈      | staging 验证；保留回退开关；监控 4xx/5xx                     |
| 发布自动化制造虚假信心      | 保留人工 Go/No-Go；机器结论最多 eligible                     |
| 外部权限长期缺失            | 把阻塞项写进本计划，不把本地通过写成发布证据                 |

## 8. 基线记录（P0-0 填写）

| 检查      | 命令                                    | 结果                                                             | 日期       | 证据                                    |
| --------- | --------------------------------------- | ---------------------------------------------------------------- | ---------- | --------------------------------------- |
| lint      | `pnpm lint`                             | 通过                                                             | 2026-11-08 | 本机基线运行                            |
| format    | `pnpm format:check`                     | 通过                                                             | 2026-11-08 | 本机基线运行                            |
| unit      | `pnpm test:unit`                        | 239 文件 2,377 项通过                                            | 2026-11-08 | 命令输出                                |
| component | `pnpm test:component`                   | 155 文件 692 项通过                                              | 2026-11-08 | 命令输出                                |
| coverage  | `pnpm test:coverage`                    | 394 文件 3,069 项通过；80.02% / 76.04% / 81.06% / 82.8%          | 2026-11-08 | 命令输出                                |
| build     | `pnpm build`                            | 276 页；51 条、11,826,696 字节                                   | 2026-11-08 | `.next/pwa-budget-report.json`          |
| PWA       | `pnpm test:e2e:pwa`                     | 99 项通过、99 项按项目跳过                                       | 2026-11-08 | Playwright 输出                         |
| 部署预检  | `pnpm deployment:check`                 | 通过                                                             | 2026-11-08 | `.next/deployment-contract-report.json` |
| 候选报告  | `pnpm release:report`（干净树）         | 通过；commit `02f3cbe`                                           | 2026-11-08 | `.next/release-candidate-report.json`   |
| 工作树    | `git status --short`、`git diff --stat` | 仅 `?? .DS_Store`；无跟踪改动；构建后 `next-env.d.ts` 为生成重写 | 2026-11-08 | git 输出                                |

`pnpm build` 会重建 `.next`；P0-3 已把 CI 顺序改为 build 后生成部署/迁移/候选报告，并显式检出 PR 头 SHA。

## 9. 跟踪表

| ID    | 优先级 | 任务                     | 状态   | 负责人 | 证据                                                                                                                                                                                |
| ----- | ------ | ------------------------ | ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0-0  | P0     | 基线冻结                 | 已完成 | 维护者 | 第 8 节                                                                                                                                                                             |
| P0-1  | P0     | 聚合验证脚本             | 已完成 | 维护者 | `scripts/verify-local.mjs`；`--dry-run`、`verify:quick` 通过                                                                                                                        |
| P0-2  | P0     | progress 快照化          | 已完成 | 维护者 | progress 163 行；迁移段在 history                                                                                                                                                   |
| P0-3  | P0     | CI 证据对齐              | 已完成 | 维护者 | CI 检出 PR 头 SHA、concurrency、生产 E2E 构建、build 后报告与 SHA artifact；本地生产 Chromium 6 项通过                                                                              |
| P0-3e | P0     | 真实 PR 运行验证         | 阻塞   | 维护者 | 需 GitHub 权限触发一次 PR 并核对 artifact、head SHA 和候选报告                                                                                                                      |
| P0-4  | P0     | 指标来源校验             | 已完成 | 维护者 | `scripts/check-doc-metrics.mjs`；`docs:check`                                                                                                                                       |
| P1-1  | P1     | 工具注册一致性           | 已完成 | 维护者 | 派生校验：`registration-consistency.test.ts`、`registry:check`、Worker 自动发现；单一清单/codegen 后置                                                                              |
| P1-2a | P1     | 下载机制共享             | 已完成 | 维护者 | `download-shared.ts`；`download-shared.test.ts`；一致性守卫；`verify:quick`、`build`                                                                                                |
| P1-2b | P1     | 复制反馈共享             | 已完成 | 维护者 | `src/lib/clipboard.ts`；`clipboard.test.ts`；一致性守卫；7 直接写入 + 3 静默复制收敛；`verify:quick`、`build`、5 项 Chromium                                                        |
| P1-2c | P1     | 结果/错误组件共享        | 已完成 | 维护者 | `tool-feedback-shared.tsx`；144 处 alert、20 结果卡、22 空结果收敛；一致性守卫；`verify:quick`、`build`、8 项 Chromium                                                              |
| P1-3  | P1     | 双语完整性               | 已完成 | 维护者 | `bilingual-consistency.test.ts`；`i18n:check`；registry/字典/源码守卫；明确 locale 传递；`verify:quick`、`build`、2 项 Chromium                                                     |
| P1-4  | P1     | 文档合并                 | 已完成 | 维护者 | `docs/release-index.md`；`docs/adr/`；链接/锚点校验；`docs:check`、`format:check`、`verify:quick`                                                                                   |
| P2-1  | P2     | 外部证据校验             | 已完成 | 维护者 | `github-evidence.mjs`；PR/run/compare/分支保护 API 复核；负向测试；真实证据待外部 Token                                                                                             |
| P2-2a | P2     | 供应链证据骨架           | 已完成 | 维护者 | `supply-chain-evidence.mjs`；PR SBOM/Trivy artifact；`regional-supply-chain.yml` dispatch 骨架；`supply-chain:verify`；14 项单元测试、`deployment:check`、`verify:delivery`         |
| P2-2b | P2     | 真实 registry 证据       | 阻塞   | 维护者 | 需区域本地 runner、registry digest、cosign 密钥、cn Trivy 镜像源和两区 artifact                                                                                                     |
| P2-3  | P2     | smoke 语义统一           | 已完成 | 维护者 | `evidenceMode` staging/ci-local；CI plan smoke；promotion/external 拒绝 ci-local；定向测试                                                                                          |
| P2-4a | P2     | 安全头/CSP 基线          | 已完成 | 维护者 | `src/lib/security/headers.ts`；report-only 默认；单元/E2E/构建通过                                                                                                                  |
| P2-4b | P2     | 受控代理 IP              | 已完成 | 维护者 | `src/lib/security/client-ip.ts`；反馈限流/Turnstile 接入；单元/路由测试                                                                                                             |
| P2-4c | P2     | internal ACL/限流        | 已完成 | 维护者 | `src/lib/security/internal-access.ts`；403/429/503 与路由测试                                                                                                                       |
| P2-4d | P2     | 迁移台账                 | 已完成 | 维护者 | `migration-ledger.mjs`；`migrations:check`、dry-run/apply/baseline；报告进 CI                                                                                                       |
| P2-4e | P2     | staging 安全演练证据契约 | 已完成 | 维护者 | `staging-security-evidence.mjs`；`security:prepare-drill`/`security:verify-drill`；两区 CSP/代理/internal/迁移回滚负向测试；`verify:quick`、`verify:delivery`、pending 模板失败关闭 |
| P2-4f | P2     | 真实 staging 安全演练    | 阻塞   | 维护者 | 需 staging、真实代理头、数据库备份和区域权限                                                                                                                                        |

状态只使用：未开始 / 进行中 / 阻塞 / 已完成。完成项必须附命令、报告或提交 SHA。

## 10. 建议的第一个任务

先做 **P0-1 + P0-2**：

1. 新增 `verify:local` 四档脚本，并在 `README.md`/`AGENTS.md` 中只保留命令入口。
2. 把 `docs/development-progress.md` 的逐工具叙事移到 `docs/development-history.md`，把当前文档压到 200 行以内。
3. 用 `verify:quick` 和 `pnpm format:check` 验证；提交一个 `chore: streamline verification and progress docs`。

P0-3 本地实现已完成，真实 PR 运行验证见 P0-3e。发布证据采集继续作为并行旁线，不阻塞内部优化。

> 2026-11-08：P0-1 + P0-2 + P0-4 已完成并验证；P0-3 保持阻塞。
>
> 2026-11-09：P1-1 已完成（派生校验 + Worker 入口自动发现）；单一清单/codegen 仍后置。
>
> 2026-11-09：P1-2 拆分为 a/b/c；P1-2a 下载机制共享已完成（共享 helper 转调、重复实现收敛、组件与构建验证通过）。
>
> 2026-11-09：P1-2b 复制反馈共享已完成（统一 helper 与成功/失败文案，移除 7 处直接 clipboard、3 处静默复制、重复 toast 和本地失败文案；单元/组件/构建与定向 Chromium 通过）。
>
> 2026-11-09：P1-2c 结果/错误组件共享已完成（`tool-feedback-shared.tsx`；119 个文件 144 处 `role="alert"`、20 个结果卡与 22 个空结果块收敛；组件测试与一致性守卫、`verify:quick`、`build`、8 项定向 Chromium 通过），P1-3/P1-4 待办。
>
> 2026-11-09：P1-3 双语完整性已完成（`bilingual-consistency.test.ts` 校验 registry/字典双语非空、en 无中文和源码中文 UI 守卫；`i18n:check` 定向入口；csv/tsv 改为显式 `locale` 传递；`verify:quick`、`build`、2 项定向 Chromium 通过），P1-4 待办。
>
> 2026-11-09：P1-4 文档合并已完成（新增 `release-index.md` 单一发布入口与 `docs/adr/` dated ADR；Pro/区域决策迁移并保守去重；`docs:check` 增加本地链接/锚点校验；`docs:check`、`format:check`、`verify:quick` 通过），Phase 2 收口；P0-3 继续阻塞。
>
> 2026-11-09：P2-4a 安全头基线已完成（全站 `Permissions-Policy`/nosniff/referrer/frame 与默认 report-only CSP，Turnstile 源按构建条件加入；enforce 由 `IT_TOOLS_CSP_MODE` 控制，staging 验证前不切换）。
>
> 2026-11-09：P2-4b 受控代理 IP 已完成（显式 header/hops 策略、XFF 右侧可信跳数、反馈 HMAC 与 Turnstile `remoteip` 接入、缺失/非法配置失败关闭；deployment readiness 对 feedback 报 `CONFIG_INVALID`）。
>
> 2026-11-09：P2-4c internal ACL/限流已完成（可选 CIDR allowlist、固定窗口限流、403/429/503 与 no-store 响应；两个 internal 路由接入）。
>
> 2026-11-09：P2-4d 迁移台账已完成（顺序/命名/事务/危险语句校验、SHA-256 报告、`schema_migration` 台账、dry-run/apply/baseline、advisory lock；`migrations:check` 进入 `verify:delivery` 与 PR CI）。`pnpm verify:delivery`、完整生产 PWA（99 通过/99 跳过）与定向安全头/反馈 Chromium 通过；完整 Chromium 的 15 条既有 CodeMirror 断言失败不属于本项。P2-4e 保持阻塞。

> 2026-11-09：P2-1 GitHub API 复核已完成本地可验证部分（`github-evidence.mjs` 校验 PR 头 SHA、Actions run ID/状态/工作流/事件/提交、后继提交 compare 的 docs-only 变更和 `main`/`codex/dev` 分支保护；`release:verify-external` 缺少 `GITHUB_TOKEN`/`GH_TOKEN` 时失败关闭，并把脱敏 `githubVerification` 写入 `.next/` 报告；16 项定向单元测试覆盖假 run ID、错 SHA、失败 run、伪造 URL、缺保护、错 PR 头和后继应用改动）。真实 PR/run/分支保护证据仍需有权限环境采集，P2-3 为下一项。

> 2026-11-09：P0-3 本地部分已完成（CI 检出 `pull_request.head.sha`、`fetch-depth: 0`、PR concurrency、build 后生成部署/迁移/候选报告、artifact 名称含 SHA；Playwright CI 改为显式生产构建后运行，`next-env.d.ts` 机器替换已恢复；`release:report` 工作流契约加入 head SHA/concurrency/production build/artifact 片段）。生产构建、定向 Chromium 6 项（feedback/security headers）和 dirty `release:report` 演练通过；真实 PR 运行仍待 GitHub 权限，记为 P0-3e。

> 2026-11-09：P2-3 smoke 语义统一已完成（`regional-smoke` 增加 `evidenceMode`，HTTPS staging 必须携带同一部署计划并匹配 origin，loopback/CI 固定为 `ci-local`；`deployment:verify-promotion` 和 `release:verify-external` 拒绝非 staging；区域容器 workflow 生成 CI 计划并用 `REGIONAL_SMOKE_PLAN` 运行 smoke，artifact 含计划和报告）。定向区域 smoke/promotion/external 测试 78 项与本地 CI 计划 smoke 通过；P2-2/P2-4e 继续阻塞。

> 2026-11-09：P2-2a 供应链本地切片已完成（`supply-chain-evidence.mjs` 校验两区不可变 digest、SPDX SBOM 哈希、Trivy 严重度、global keyless 与 cn 区域本地 key 签名；PR 容器矩阵改为检出 PR 头 SHA 并上传 SBOM/Trivy artifact；新增 `Regional supply chain` dispatch 骨架和 `supply-chain:verify` 门禁；`deployment:check` 与 `release:report` 锁定工作流片段）。真实 registry 推送、digest、签名和两区 artifact 仍需区域权限，记为 P2-2b。

> 2026-11-09：P2-4e staging 安全演练证据契约已完成本地切片（`staging-security-evidence.mjs` 校验两区 CSP report-only 观察、受控代理 IP、internal ACL/限流状态码和迁移 dry-run/apply/restore；证据绑定当前完整 SHA 和 `migrations/*.sql` 最新校验和；新增 `security:prepare-drill`/`security:verify-drill` 与负向测试；结论最多 `eligible-for-staging-security-manual-approval`）。真实 staging、代理头、数据库备份与区域权限仍未执行，记为 P2-4f，发布和产品状态不提升。
