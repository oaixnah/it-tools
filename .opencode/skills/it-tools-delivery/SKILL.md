---
name: it-tools-delivery
description: Use when implementing, fixing, or closing a tool or module task in the it-tools repo (新增工具、修复工具、模块治理、注册表、Worker、i18n、PWA 预算). Covers preflight, vertical delivery order, layered verification, and handoff closeout.
---

# IT Tools 工具交付

## 适用

- 新增或修改 `src/features/tools/*`、`src/lib/tools/*`。
- 修复单个工具缺陷、补测试、接入工作区/历史/PWA。
- 3–5 个相关工具的模块治理。
- 不用于发布、部署或外部证据采集；改用 `it-tools-release`。

## 启动预检

1. 按 `AGENTS.md` 的 PR 规则确认工作分支从 `main` 拉出且为短期分支；不要直接修改 `main`。
2. `git status --short` 和 `git diff --stat`；工作树中的用户改动必须保留并在最终回复说明。
3. 读 `AGENTS.md` 和 `docs/active-development.md`；只在需要时读 `docs/development-progress.md` 的相关章节。
4. `git log --oneline -5` 确认当前提交与交接页基线一致。
5. 定位工具的注册表、渲染器、图标、Worker 构建和现有测试。
6. 明确本次是「单工具纵向交付」还是「模块治理」，不要把两者混成一个任务。

## 事实源

- 工具定义与数量：`src/lib/tools/catalog/`（兼容入口 `src/lib/tools/registry.ts`）、`src/lib/tools/types.ts`。
- 当前状态、风险、近期方向：`docs/development-progress.md`。
- 未提交恢复点：`docs/active-development.md`（≤80 行）。
- 长期范围：`docs/product-blueprint.md`。
- 历史证据：`docs/development-history.md`，默认不读。
- PWA 预算：`config/pwa-budget.json`；构建报告 `.next/pwa-budget-report.json`。

## 交付顺序

1. **契约与纯逻辑**：`src/lib/tools/<module>/types.ts`、`transform.ts`、`*.test.ts`。先定义公共类型、资源上限、错误码、隐私级别。
2. **Worker**：Worker 源清单在 `src/lib/workers/manifest.mjs`，`scripts/build-workers.mjs` 按清单构建；入口使用 `src/lib/workers/handler.ts` 的 `registerWorkerHandler` 自注册 handler，只导入 `src/lib/workers`、`src/lib/shared` 与 `src/lib/tools/<domain>` 的纯逻辑/协议；领域负载协议放 `src/lib/tools/<domain>/worker-protocol.ts`。工具执行器放在 `src/features/tools/<slug>/worker-executor.ts`，通过 `src/lib/workers/executor.ts` 的 `executeWorkerTask` 按清单 profile（或兼容 `createWorkerToolExecutor`）执行，保持可取消、超时、失败关闭。
3. **UI**：`src/features/tools/<slug>/*.tsx`，默认 `"use client"`；只通过注入的 executor 调 Worker；复制/下载、错误 `role="alert"`、键盘/axe、中英文文案。
4. **平台注册**：`src/lib/tools/registry.ts`、`src/features/tools/tool-renderer.tsx`、`src/components/layout/tool-icon.tsx`、注册表测试。缺一处就会出现 404、搜索不到或 PWA 离线失败。
5. **验收**：先跑受影响测试，再按下方矩阵升级。
6. **文档**：更新 `docs/active-development.md` 和 `docs/development-progress.md`；耐久细节写 `docs/development-history.md`。PWA 数字只抄 `.next/pwa-budget-report.json`。

## 验证矩阵

常规收口优先使用 `pnpm verify:quick`、`verify:delivery`、`verify:module` 或
`verify:release`；PR CI `quality` 使用 `pnpm verify:ci`，命令序列由
`scripts/verify-local.mjs` 单源维护。下表用于定位单个失败或开发中的定向运行。

| 改动                      | 最小命令                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------- |
| 纯逻辑                    | `pnpm test:unit -- <test-file>`                                                        |
| 组件/交互                 | `pnpm test:component -- <test-file>`                                                   |
| 用户流程                  | `pnpm exec playwright test e2e/app.spec.ts --project=chromium -g "<tool>"`             |
| 路由/构建/注册表/离线清单 | `pnpm registry:check` + `pnpm build` + 定向 `pnpm test:e2e:pwa`                        |
| 单工具交付                | `pnpm lint` + `pnpm format:check` + 受影响 unit/component + 定向 Chromium              |
| 模块治理                  | 交付门槛 + `pnpm build` + 完整 `pnpm test:e2e:pwa` + 关键移动端 + bundle/registry 对比 |
| 发布候选                  | 交给 `it-tools-release`，不要用本技能代替                                              |

- 本地 `pnpm test:e2e:chromium` 使用开发服务器；CI 在 `pnpm verify:ci` 之后执行显式生产构建再运行它，`pnpm test:e2e:pwa` 也始终使用生产构建。不要把本地开发态结果表述为 CI 或生产验证。
- 开发中只跑受影响用例；不要在单工具交付时顺手跑完整跨浏览器矩阵。

## 易漏点

- `registry.ts` 与 `tool-renderer.tsx` 的 slug 必须一致；新图标要同时改 `types.ts` 的 union、`tool-icon.tsx` 的 map 和 `registry.test.ts` 期望表。`pnpm registry:check` 会锁定 registry/renderer/icon/feature/worker/PWA 引用。
- 新 Worker 源文件需同步登记 `src/lib/workers/manifest.mjs`（名称、源码、URL、超时、标签、PWA 关键/按需与 handler），并在入口用 `registerWorkerHandler` 自注册；`scripts/build-workers.mjs` 只构建清单中的源，PWA 按需 Worker 资产从清单派生；`pnpm registry:check` 校验清单、源文件、handler 与 PWA 引用一致。
- 新增工具会进入 PWA 离线壳；CJK/长文本、文件端口、`secret`/`personal` 保留策略都要有测试。
- 大量工具使用内联 `zh ? ... : ...` 文案；新增时至少保证中英文都完整，不要只写中文。
- 不要在 API、Worker 或 UI 日志中输出用户输入、密钥、Token、文件内容。
- 不要降低现有冷启动离线工具集合来换预算。
- 草稿/历史默认关闭；`secret` 工具不得接入持久化。

## 收尾

- 按 `AGENTS.md` 的 PR 流程提交、push 短期分支并创建指向 `main` 的 PR；在所需检查通过且仓库所有者确认后再合并，合并后删除短期分支，不直接 push `main`。
- `docs/active-development.md` 只保留当前交接，≤80 行；过程日志不要写进 `development-progress.md`。
- 只记录已有实现和测试证据；不能把本地通过写成发布或用户验证。
- 仓库约定是一个完整交付一个 Conventional Commit；如果宿主代理策略不允许自动提交，保留改动并在回复中说明未提交。
- 最终回复列出：改动、验证命令与结果、未跑项及原因、未提交/未跟踪文件、PR 链接与必需检查结果。
