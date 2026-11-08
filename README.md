# IT Tools

> Online tools for IT Developers.

Privacy-first, bilingual developer utilities built with Next.js App Router and
shadcn/ui. Tool input is processed locally whenever possible.

## Development

```bash
pnpm install
pnpm dev
```

Use the aggregate verification entry points for routine work:

```bash
pnpm verify:quick      # lint, format, unit/component tests, documentation checks
pnpm verify:delivery   # quick plus deployment contract and production build
pnpm verify:module     # delivery plus the full production PWA suite
pnpm verify:release    # module plus clean-worktree release candidate report
```

`pnpm verify:<mode> -- --dry-run` prints the command sequence without running
it. Run targeted commands when narrowing a failure:

```bash
pnpm lint
pnpm format:check
pnpm test                  # all Vitest projects (local concurrency capped at 4)
pnpm test:unit             # Node-compatible src/lib logic
pnpm test:component        # component and interaction tests in jsdom
pnpm registry:check        # tool registry, renderer, icon, feature, worker consistency
pnpm test:coverage         # all Vitest projects with coverage thresholds
pnpm test:e2e:chromium     # everyday Chromium browser check
pnpm test:e2e              # full desktop, mobile, Firefox, and WebKit matrix
pnpm test:e2e:pwa          # production PWA and offline checks
pnpm build                 # also writes .next/pwa-budget-report.json
```

Local Playwright runs use at most two workers. CI retains its existing test
coverage and automatic concurrency. Pass Vitest `--maxWorkers` or Playwright
`--workers` after `--` when a one-off override is needed.

Feature work follows [AGENTS.md](AGENTS.md): one tool vertically, modules of
3–5 related tools, targeted verification, and a module-governance checkpoint.
The executable checklists live in `.opencode/skills/`. PWA limits live in
`config/pwa-budget.json`.

## Documentation

Start with:

- [Repository guidelines](AGENTS.md) — workflow rules, verification ladder, and handoff/commit conventions.
- [Development optimization plan](docs/development-optimization-plan.md) — prioritized maintenance, verification, tooling, security, and release-evidence improvements.
- [Product blueprint](docs/product-blueprint.md) — complete feature catalog, platform capabilities, monetization, and acceptance criteria.
- [Active development](docs/active-development.md) — compact checkpoint scope, working-tree state, verification, and executable handoff.
- [Development progress](docs/development-progress.md) — current implementation status, known gaps, quality baseline, and roadmap.
- [Development history](docs/development-history.md) — archived milestone evidence and update history, read only when tracing prior decisions.

Specialized contracts:

- [Roadmap decision framework](docs/roadmap-decision-framework.md) — four-axis status, evidence levels, and weighted prioritization.
- [Release readiness checklist](docs/release-readiness-checklist.md) — candidate identity, CI, accessibility, privacy, offline, and Go/No-Go gates.
- [External release evidence](docs/external-release-evidence.md) — same-SHA remote, regional, manual, and trial evidence.
- [Usability trial protocol](docs/usability-trial-protocol.md) — bilingual moderated tasks, anonymous session records, and evidence aggregation.
- [Regional deployment readiness](docs/regional-deployment-readiness.md) and [HMAC rotation](docs/regional-hmac-rotation.md).
- [PWA offline architecture](docs/pwa-offline-architecture.md).
- [Pro value contract](docs/pro-value-contract.md) and [provider decision](docs/pro-provider-decision.md).
- [Automation API](docs/automation-api.md), [Team spaces](docs/team-spaces.md), and [account deletion operations](docs/account-deletion-operations.md).
- [Code editor history governance](docs/code-editor-history-governance.md) and [strict text file import governance](docs/strict-text-file-import-governance.md).
