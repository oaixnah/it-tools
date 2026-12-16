# PWA 离线工具壳架构

> 本文档的「验证基线」是 2026-07-28 决策时快照；当前工具数、预缓存条目和字节数以 `src/lib/tools/registry.ts` 和 `pnpm build` 生成的 `.next/pwa-budget-report.json` 为准。发布证据入口见[发布与证据索引](release-index.md)。

## 决策

默认预缓存保留中英文首页、通用离线页、中英文离线工具壳、应用 Chunk
和四个关键 Worker，不再逐一缓存当时的 58 个工具的 116 份静态 HTML。

工具文档继续使用 `NetworkFirst`：

1. 在线时返回并运行时缓存真实 SSR 页面，Metadata 与 SEO 不变。
2. 断网时优先返回已运行时缓存的真实页面。
3. 未访问过的注册工具按 URL 语言回退到对应离线工具壳。
4. 工具壳在 hydration 后严格解析真实 pathname，挂载现有工具、工作区和历史 Provider。
5. 非注册工具和其他文档不使用工具壳，继续回退通用 `/offline`。

工具壳路由为 `/{locale}/offline-tools`，只作为 Service Worker 内部回退并标记
`noindex, nofollow`。后续新增工具不再固定增加两份预缓存 HTML，只按实际新增
Chunk 和字节进入三级预算。

## 预缓存计划与预算单一来源

- `src/lib/pwa/offline-config.ts` 保留语言列表、离线路径、固定预缓存路由、按需资产和兜底路由的唯一配置来源；`getPwaHomeUrl` 按 locale 生成首页路径，`getPwaOfflineFallbackRoutes` 按 locale 顺序生成工具壳兜底路由及通用兜底。
- `src/lib/pwa/precache-plan.ts` 的纯函数 `createPwaPrecachePlan` 从 locale 配置、工具目录的离线能力、Worker 清单的关键/按需分类和离线资产派生固定路由、构建 glob 与忽略项、兜底路由；`createPwaPrecachePlan` 与 `applyPwaPrecachePlan` 不依赖 React 或 Node IO。
- `src/app/serwist/[path]/route.ts` 使用该计划配置 Serwist；`manifestTransforms` 把构建 glob 路径规范化为 URL、追加固定路由，并把最终结构化清单写入 `.next/pwa-precache-manifest.json`（`schemaVersion: 1`，每项包含 `url` 与 `revision`）。写入结果与构建后 Service Worker 清单的 URL 集合和顺序一致。
- `scripts/report-pwa-budget.mjs` 只读取并校验结构化清单，按 URL 解析文件体积并生成原路径与 schema 的 `.next/pwa-budget-report.json`；不再读取或正则解析打包后的 `sw.js`，也不再读取 `sw.js.body`。清单格式错误、重复 URL 或非法路径会失败关闭。
- `src/app/sw.ts` 的兜底条目改用 `getPwaOfflineFallbackRoutes` 遍历 locale 生成，匹配条件复用 `matchesPwaOfflineFallbackRequest`；离线页的语言链接通过 `getPwaHomeUrl` 与 locale 列表派生。页面 DOM、文案、缓存匹配、过期与更新确认策略保持不变。

## 候选与取舍

- 提高 140 条硬上限：没有降低安装成本或线性增长，拒绝。
- 只缓存一种语言并跨语言复用：会返回错误语言和 Metadata，拒绝。
- 将全部 HTML 压缩为自定义归档：需要新的安装、解压、索引和版本协议，回退面过大，拒绝。
- 双语离线工具壳：保留在线 SSR、复用现有客户端资源和存储协议，选择。

## 兼容、迁移与回退

- 不修改工具 URL、公共 API、草稿、历史、IndexedDB 或隐私边界。
- `skipWaiting: false` 保持不变；旧 Service Worker 在用户确认更新前继续使用旧缓存。
- 新版本激活后由既有 `cleanupOutdatedCaches` 清理旧预缓存，不提前破坏当前页面。
- 如需回退，恢复逐工具预缓存清单并移除工具壳匹配；已有部署仍按 Service Worker
  更新确认流程迁移。

## 验证基线

- 2026-07-28 生产构建：127 个静态页面，28 个初始 Cache Storage 条目，
  5,923,971 字节；条目、字节和安装均处于目标档。
- 相对原 140 条、16,174,995 字节减少 112 条和 10,251,024 字节。
- Chromium 全新安装后验证当时 58 个工具的中英文路由均可断网直达；在线预热页面
  继续使用真实缓存，未预热页面使用对应语言工具壳。
- 完整生产 PWA 套件 4 项通过、4 项按项目条件跳过，覆盖 Worker 家族、移动端
  离线状态、工作区导航和无输入外发。
