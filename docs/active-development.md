# 当前开发交接

> 本页是短任务检查点的连续性来源，必须保持在 80 行以内。任务启动先核对本页、`git status --short`、`git diff --stat` 和最新提交；完整历史见[开发历史归档](development-history.md)。

## 当前状态

| 项目       | 当前值                                              |
| ---------- | --------------------------------------------------- |
| 状态       | 已完成；工具浏览器验收与回归修复通过                |
| 当前模块   | 计算基础（工具 1/4：`number-base-converter`）       |
| 当前目标   | 数字表示工具验收                                    |
| 当前检查点 | Tool acceptance                                     |
| 开始基准   | `9aa8284`；UI 与平台集成已提交且工作树原本干净      |
| PWA 累计   | 122 条、13,343,428 字节；条目与字节均处于目标预算内 |
| 开始日期   | 2026-07-27（Asia/Shanghai）                         |

## 成功标准

- Chromium 验证中英文路由与四种模式关键流程、严格错误、复制和下载。
- 真实工作区验证草稿、预设、历史恢复和文本结果传递。
- Chromium 键盘与 axe 无 serious/critical 问题，Pixel 7 无横向溢出。
- 验收发现的本工具缺陷有组件回归，lint 与格式检查通过。

## 范围与决定

- 模块锁定 `number-base-converter`、`unit-converter`、`math-calculator`、`network-calculator`。
- 本检查点只做定向浏览器验收及其发现的本工具缺陷；不扩入下一个工具、生产 PWA 或模块治理。
- 主流程同时覆盖桌面与 Pixel 7；工作区完整流程和 axe 只在 Chromium 运行。
- 开发态 Next 调试数据不作为产品持久化；隐私断言检查无内容写请求和产品 localStorage。

## 已完成

- 新增四模式、复制下载、双语、隐私及移动端主流程浏览器验收。
- 新增草稿、预设、历史恢复、文本传递和键盘 axe 验收。
- 修复草稿回写相同主输入时错误清空结果的问题，并增加组件回归。
- 更新启动器/全路由验收清单、当前进度和历史里程碑。

## 当前检查点文件

- 浏览器：`e2e/app.spec.ts`、`e2e/accessibility.spec.ts`。
- 回归：数字表示工作台及其组件测试。
- 治理：本页、`docs/development-progress.md`、`docs/development-history.md`。

## 验证

- Chromium：3 项通过；Pixel 7：1 项通过。
- 组件 Vitest：1 个文件、6 项通过。
- 定向 lint 与格式检查通过；本检查点未改变路由、构建或公共契约，未重复生产构建。
- 上一检查点生产证据保持：107 个静态页面、122 条、13,343,428 字节预缓存。

## 剩余风险

- Firefox/WebKit、人工 Safari + VoiceOver 和生产离线矩阵由 CI、发布清单及模块治理承担。
- 系统 `pnpm` 入口在版本解析时挂起，本地验证继续使用锁定二进制。
- 模块 PWA、注册表、共享数值代码与体积治理留至 4 工具模块收尾。

## 下一任务目标

只做 `unit-converter` 的 Contract and core logic：公共类型、纯转换和定向单元测试；不得接 UI、注册表、Worker、浏览器验收或模块治理。
