# 外部发布证据包

本流程把远端 CI、分支保护、真实双区域晋级、人工无障碍/隐私和首轮试用汇总绑定到同一个完整提交。它只会得出 `eligible-for-final-manual-go-no-go`，不会自动宣布 Go、部署或切流。

本流程是[发布与证据索引](release-index.md)中的外部证据所有者；候选门槛、区域模型和试用协议分别链接到各自文档。

## 使用顺序

1. 在候选提交上完成 `release:report`，保存 CI 上传的候选、部署和 PWA 报告；然后生成与当前 SHA 绑定的待填写模板：

   ```bash
   pnpm release:prepare-external
   ```

   默认输出为 `.next/release/external-evidence-template.json`。模板中的远端、分支保护、人工和试用状态故意保持 `pending`/失败值，未经真实证据填写一定不能通过验收；重复生成时使用新的 `--output` 路径，命令不会覆盖已有文件。

2. 填写过程中可反复生成非授权状态报告；区域晋级报告尚未取得时可省略对应参数：

   ```bash
   pnpm release:status-external -- \
     --evidence .next/release/external-evidence-template.json \
     --regional-promotion <regional-promotion-evidence.json>
   ```

   输出覆盖 `.next/release/external-evidence-status.json`，分别显示 candidate、remote、regionalPromotion、manual、usability 的 `ready`、`not-ready` 或 `blocked` 及首个稳定问题码。命令在 `not-ready` 时仍正常结束，便于迭代采集；该报告不是发布证据，即使五组 ready 也只表示可以运行严格验收。

3. 收集候选 PR 的 `CI / quality`、global/cn 容器任务，以及候选或未改变应用代码的后继提交连续三次成功的完整浏览器/PWA 运行；其中至少一次由 `schedule` 触发。后继提交必须附不含应用改动的差异证据。
4. 由管理员确认 `main` 与 `codex/dev` 都要求 `CI / quality` 和两个区域容器检查。
5. 用真实本区域名、不可变 registry digest 和独立 readiness 密钥生成部署计划、两份区域 smoke 报告，再运行 `deployment:verify-promotion`。
6. 完成发布清单中的 Chromium 键盘、Safari + VoiceOver、隐私检查，以及 5–8 名开发者试用汇总。
7. 在生成的模板中填写下面定义的脱敏字段，保存在受控路径且不要提交；然后运行：

```bash
pnpm release:verify-external -- \
  --evidence <external-evidence.json> \
  --regional-promotion <regional-promotion-evidence.json>
```

输出写入 `.next/release/external-release-gate-report.json`。命令要求工作树没有已跟踪改动，所有证据与当前 `HEAD` 一致，且输出路径只能位于 `.next/`。

## 数据最小化

- 证据 URL 必须是无用户名、密码、查询参数或 fragment 的 HTTPS 地址；不要使用带签名 Token 的临时下载链接。
- `reviewerId` 只能是 2–64 位内部匿名标识，不填姓名或邮箱。
- 试用只填写人数和任务汇总，不放参与者编号、原话、输入、生成密码、截图或录屏。
- 不把 GitHub Token、readiness 密钥、registry 凭据、HAR、环境变量或供应商响应放入证据包或机器报告。
- 详细证据应保存在权限受控系统中；JSON 只保存可审计引用和聚合结论。

## 外部证据 JSON 模板

把所有 `<FULL_SHA>` 替换为同一个 40 位小写提交 SHA，并把示例 URL 换成长期可审计的证据页面。

```json
{
  "schemaVersion": 1,
  "candidate": {
    "commit": "<FULL_SHA>",
    "branch": "codex/dev",
    "prUrl": "https://github.example/pull/42"
  },
  "remote": {
    "quality": {
      "commit": "<FULL_SHA>",
      "status": "success",
      "evidenceUrl": "https://github.example/actions/runs/100"
    },
    "regionalContainers": [
      {
        "region": "global",
        "commit": "<FULL_SHA>",
        "status": "success",
        "evidenceUrl": "https://github.example/actions/runs/101"
      },
      {
        "region": "cn",
        "commit": "<FULL_SHA>",
        "status": "success",
        "evidenceUrl": "https://github.example/actions/runs/102"
      }
    ],
    "fullBrowser": [
      {
        "commit": "<FULL_SHA>",
        "applicationCommit": "<FULL_SHA>",
        "status": "success",
        "trigger": "push",
        "completedAt": "2026-08-01T10:00:00Z",
        "evidenceUrl": "https://github.example/actions/runs/103",
        "unchangedApplicationEvidenceUrl": null
      },
      {
        "commit": "<FULL_SHA>",
        "applicationCommit": "<FULL_SHA>",
        "status": "success",
        "trigger": "schedule",
        "completedAt": "2026-08-02T10:00:00Z",
        "evidenceUrl": "https://github.example/actions/runs/104",
        "unchangedApplicationEvidenceUrl": null
      },
      {
        "commit": "<FULL_SHA>",
        "applicationCommit": "<FULL_SHA>",
        "status": "success",
        "trigger": "workflow_dispatch",
        "completedAt": "2026-08-03T10:00:00Z",
        "evidenceUrl": "https://github.example/actions/runs/105",
        "unchangedApplicationEvidenceUrl": null
      }
    ],
    "fullBrowserConsecutive": true,
    "fullBrowserSequenceUrl": "https://github.example/actions/workflows/full-browser",
    "branchProtection": [
      {
        "branch": "main",
        "enabled": true,
        "requiredChecks": [
          "CI / quality",
          "Regional container / image (global)",
          "Regional container / image (cn)"
        ],
        "evidenceUrl": "https://github.example/settings/branches/main"
      },
      {
        "branch": "codex/dev",
        "enabled": true,
        "requiredChecks": [
          "CI / quality",
          "Regional container / image (global)",
          "Regional container / image (cn)"
        ],
        "evidenceUrl": "https://github.example/settings/branches/codex-dev"
      }
    ]
  },
  "manual": {
    "keyboard": {
      "commit": "<FULL_SHA>",
      "status": "passed",
      "reviewerId": "reviewer-keyboard",
      "completedAt": "2026-08-03T11:00:00+08:00",
      "evidenceUrl": "https://evidence.example/manual/keyboard"
    },
    "voiceOver": {
      "commit": "<FULL_SHA>",
      "status": "passed",
      "reviewerId": "reviewer-voiceover",
      "completedAt": "2026-08-03T12:00:00+08:00",
      "evidenceUrl": "https://evidence.example/manual/voiceover"
    },
    "privacy": {
      "commit": "<FULL_SHA>",
      "status": "passed",
      "reviewerId": "reviewer-privacy",
      "completedAt": "2026-08-03T13:00:00+08:00",
      "evidenceUrl": "https://evidence.example/manual/privacy"
    }
  },
  "usability": {
    "commit": "<FULL_SHA>",
    "participants": { "total": 5, "zh": 2, "en": 3, "excluded": 0 },
    "tasks": [
      {
        "id": "json-yaml",
        "attempts": 5,
        "independent": 4,
        "assisted": 1,
        "failed": 0
      },
      {
        "id": "draft-lifecycle",
        "attempts": 5,
        "independent": 4,
        "assisted": 0,
        "failed": 1
      },
      {
        "id": "secure-generator",
        "attempts": 5,
        "independent": 4,
        "assisted": 1,
        "failed": 0
      }
    ],
    "repeatedBlockingIssueByLocale": false,
    "unresolvedBlockerOrSevere": false,
    "privacyUnderstandingPassed": true,
    "evidenceUrl": "https://evidence.example/usability/summary"
  }
}
```

若完整浏览器运行发生在未改变应用代码的后继提交上，`commit` 填该运行的完整 SHA，`applicationCommit` 仍填候选 SHA，并把 `unchangedApplicationEvidenceUrl` 从 `null` 改为证明两者之间没有应用改动的 HTTPS 差异页面。候选自身的运行必须保持 `null`。

## 失败关闭规则

以下任一情况都会拒绝生成报告：

- 任一证据不是当前完整 SHA、后继运行未绑定候选应用提交和无应用改动差异，或双区域晋级报告不是同一 revision；
- CI、任一区域容器、三次完整浏览器运行或分支保护未通过；
- 三次完整运行并非按时间递增，或没有定时运行；
- 键盘、VoiceOver、隐私任一人工检查未通过；
- 有效参与者不在 5–8 名、任一语言少于 2 名、三项任务数据不完整或总体独立完成率低于 80%；
- 任一语言存在重复阻断问题、仍有阻断/严重问题，或关键隐私理解未通过；
- JSON 含多余字段、非 HTTPS/带凭据的证据 URL、非法 reviewer ID 或不一致汇总。

即使机器报告通过，仍必须由发布负责人根据[发布候选就绪清单](release-readiness-checklist.md)作出最终人工 Go/No-Go；区域晋级、切流和销售启用继续分别批准。
