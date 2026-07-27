# IT Tools

> Online tools for IT Developers.

Privacy-first, bilingual developer utilities built with Next.js App Router and
shadcn/ui. Tool input is processed locally whenever possible.

## Development

```bash
pnpm install
pnpm dev
pnpm lint
pnpm format:check
pnpm test                  # all Vitest projects (local concurrency capped at 4)
pnpm test:unit             # Node-compatible src/lib logic
pnpm test:component        # component and interaction tests in jsdom
pnpm test:coverage         # all Vitest projects with coverage thresholds
pnpm test:e2e:chromium     # everyday Chromium browser check
pnpm test:e2e              # full desktop, mobile, Firefox, and WebKit matrix
pnpm test:e2e:pwa          # production PWA and offline checks
pnpm build                 # also writes .next/pwa-budget-report.json
```

Local Playwright runs use at most two workers. CI retains its existing test
coverage and automatic concurrency. Pass Vitest `--maxWorkers` or Playwright
`--workers` after `--` when a one-off override is needed.

Feature work is grouped into modules of 3–5 related tools. Individual tools use
targeted verification; PWA, bundle, registry, shared-code, and full module
acceptance are consolidated into a module-governance checkpoint. PWA target,
warning, and hard limits live in `config/pwa-budget.json`; warnings are recorded
for module closeout, while only hard-limit breaches block a build.

## Documentation

- [Product blueprint](docs/product-blueprint.md) — complete feature catalog, platform capabilities, monetization, and acceptance criteria.
- [Active development](docs/active-development.md) — compact checkpoint scope, working-tree state, verification, and executable handoff.
- [Development progress](docs/development-progress.md) — current implementation status, known gaps, quality baseline, and roadmap.
- [Development history](docs/development-history.md) — archived milestone evidence and update history, read only when tracing prior decisions.
- [Roadmap decision framework](docs/roadmap-decision-framework.md) — four-axis status, evidence levels, and weighted prioritization.
- [Release readiness checklist](docs/release-readiness-checklist.md) — candidate identity, CI, accessibility, privacy, offline, and Go/No-Go gates.
- [Usability trial protocol](docs/usability-trial-protocol.md) — bilingual moderated tasks, anonymous session records, and evidence aggregation.
