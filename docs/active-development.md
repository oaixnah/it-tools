# 当前开发交接

> 本页是当前工具或中断任务的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目     | 当前值                                            |
| -------- | ------------------------------------------------- |
| 状态     | UI 框架与公共模块修复完成并通过验证；工作树待提交 |
| 当前模块 | UI 框架、共享 providers 与公共模块                |
| 当前任务 | 无                                                |
| PWA 累计 | 52 条、11,798,539 字节；entries/bytes 均 target   |
| 基线提交 | `c649a26`；开始日期 2026-11-10                    |

## 本次完成

- PWA：离线帮助链接的 `?tool=` 参数不再破坏预缓存匹配；移动端离线反馈上下文可恢复。
- 导航：语言切换保留 search 与 hash；404 按 zh/en 本地化。
- 工作区：提前卸载时关闭 IndexedDB；同源 stale handoff 在宽限期后清理；草稿仅在主输入为空时恢复，避免覆盖当前内容。
- 历史：动作标签集中到 `src/lib/workspace/history-actions.ts` 并补齐字面/动态动作；无冲突恢复后自动关闭抽屉；Dialog 关闭按钮支持本地化。
- 共享编辑器：语言扩展改为模块级缓存，补 `json`/`xml`/`text`，消除每次渲染重建语言扩展。
- 韧性：Turnstile 加载失败可重试；文本执行 hook 处理 rejection；文本 Worker 增加 10s 超时。
- 其他：主题菜单图标统一 16px；下载 object URL 延后 revoke；搜索与预设名改用确定性小写；首页硬编码工具数改为动态读取；`homeTaskGroups` 增加空安全与注册一致性校验；修正 XPath namespaceResolver 类型。

## 涉及工作树

- `src/app/sw.ts`、`src/lib/pwa/config.ts`、`src/lib/i18n/dictionaries.ts`、`src/app/[locale]/{pro,not-found}.tsx`
- `src/components/layout/{language-switch,sidebar-content,tool-launcher,tool-history-provider,tool-workspace-provider}.tsx`
- `src/components/ui/{dialog,dropdown-menu}.tsx`、`src/components/feedback/feedback-form.tsx`
- `src/features/tools/{data-format/editor-language,text/text-tool-shared,text/worker-executor,download-shared}.ts`
- `src/lib/tools/{search,registration-consistency.test}.ts`、`src/lib/workspace/{history-actions,workspace-data-storage}.ts`、`src/lib/tools/expression/transform.ts`

## 验证

- `pnpm verify:quick`：通过（lint、format、unit 254/2,513、component 162/729、docs:check）。
- `pnpm verify:delivery`：通过（deployment contract、migration ledger、276 页生产构建）；PWA 报告 52 条/11,798,539 字节，target。
- 定向 Chromium 6 项通过：语言切换、帮助 query、404、执行历史、搜索图标、主题。
- 定向 PWA 1 项通过：离线 `/en/help?tool=json-formatter` 可读。
- `pnpm registry:check`、`pnpm i18n:check` 通过。

## 风险与锁定边界

- P2 低风险边界项仍待按需评估：OTP 冒号、Base64 填充位、Cron 参考时刻宽松解析、TOML 日期、CSV 公式负数、ZIP EOCD、Protobuf 空消息、Compose 插值卷、Punycode 孤立代理、PAX size、E2EE 同步快照等。
- 跨标签页删除草稿仍可能被另一标签页自动保存重建。
- 文件检查器按设计只读 Gzip 头尾、不解压内容；多成员 Gzip 的 listing 仍只显示最后一个 member 的 ISIZE。
- `getToolPrivacyCopy` 仍假设 local 执行模式；首个 server/hybrid 工具交付时需同步隐私文案。
- 未改变工具注册、PWA 预缓存集合、隐私边界或服务端默认值。

## 下一任务目标

- 复核并提交当前修复批次；或按产品价值评估剩余 P2 清单。
