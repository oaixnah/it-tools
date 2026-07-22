# 当前开发交接

> 本页是短任务检查点的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目       | 当前值                                     |
| ---------- | ------------------------------------------ |
| 状态       | 已完成；浏览器与生产 PWA 验收通过，待提交  |
| 当前目标   | 关闭时区转换验收里程碑                     |
| 当前检查点 | Acceptance and closeout                    |
| 开始基准   | `4723662`；UI 与平台集成已提交且工作树干净 |
| 开始日期   | 2026-07-22（Asia/Shanghai）                |

## 成功标准

- 桌面 Chromium 与 Pixel 7 覆盖时区搜索、跨日毫秒、DST、非法输入、复制下载和双语。
- 键盘可完成来源/目标操作，初始页、选择器和 DST 结果无 axe serious/critical 问题。
- 全部 45 个工具可离线打开，桌面和移动端可断网转换并继续使用 fallback。
- PWA 保持不超过 120 个条目和 14 MiB。

## 范围与决定

- 验收固定覆盖上海来源、UTC/纽约目标及重复/不存在的纽约当地时间。
- 搜索口径为 45 个工具、44 个唯一图标；`globe-2` 允许被 Punycode 与时区转换复用。
- Firefox/WebKit 完整矩阵和 Safari + VoiceOver 人工验收继续由 CI 与发布清单承担。
- AES 手动 IV Checkbox 缺陷属于下一独立检查点，本次不修改。

## 已完成

- Playwright 主流程新增桌面/移动时区转换、DST、隐私、持久化、下载和响应式验收。
- 新增纯键盘时区选择/移除场景，并对初始页、打开的选择器和 DST 结果运行 axe。
- PWA 清单增至 45，预缓存期望增至 120；桌面和移动端均完成生产态断网转换。
- 开发进度与历史已记录时区里程碑及实际 PWA 预算证据。

## 当前检查点文件

- 浏览器验收：`e2e/app.spec.ts`、`e2e/accessibility.spec.ts`。
- 生产离线验收：`e2e/pwa.spec.ts`。
- 状态归档：`docs/development-progress.md`、`docs/development-history.md`、本页。

## 验证

- 时区核心、工作台、注册表和 PWA：4 个 Vitest 文件、49 项通过；完整 unit 45 个文件、535 项通过。
- 时区及相关搜索/路由 Playwright：5 项通过、1 项按移动端可访问性条件跳过。
- `pnpm test:e2e:pwa`：4 项通过、4 项按项目条件跳过；99 个静态页面、120 个预缓存条目。
- Cache Storage 实测 12,169,668 字节（约 11.61 MiB）；双语时区路由和断网转换通过。
- `pnpm lint`、`pnpm format:check`、`git diff --check`：通过。

## 剩余风险

- 时区规则取决于目标浏览器 ICU/IANA 数据；跨浏览器完整矩阵仍由 CI 承担。
- PWA 已达到 120 条硬上限；新增离线路由前必须先恢复条目余量。
- AES 手动 IV Checkbox 缺少共享标签约定，导致完整 component 项目存在 1 项既有失败。

## 下一任务目标

独立修复 AES 手动 IV Checkbox 可访问性回归，补充组件回归并恢复完整 component 项目通过；随后再进入 PWA 预缓存条目治理。
