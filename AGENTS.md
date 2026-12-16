# Repository Guidelines

## Project Structure & Module Organization

Build this Next.js App Router application with TypeScript and shadcn/ui. Keep routes in `src/app/`, primitives in `src/components/ui/`, layouts in `src/components/layout/`, and tool code in `src/features/tools/<tool-name>/`. Put transformations and the tool registry in `src/lib/tools/`, workers in `src/workers/`, static files in `public/`, end-to-end tests in `e2e/`, and agent workflow skills in `.opencode/skills/`.

Default to Server Components. Add `"use client"` only for interactive or browser-only code. Keep conversion logic independent of React so it can be tested and reused.

## Product Planning & Progress

Use the planning documents by role instead of loading all project history into every task:

- `docs/active-development.md` is the compact handoff for the current tool or interrupted task and the first project document to read.
- `docs/development-progress.md` is the source of truth for current implementation status, quality evidence, active risks, and near-term direction. Read only the sections relevant to the task.
- `docs/product-blueprint.md` is the source of truth for long-term scope and acceptance expectations. Read the relevant section only when the task changes product scope or needs an acceptance decision.
- `docs/development-history.md` is an audit archive. Do not read it during normal task startup; consult it only to trace an earlier decision or implementation milestone.

When a change completes a tool, platform capability, or milestone, update `docs/development-progress.md` in the same change. Move durable milestone detail and update-log entries to `docs/development-history.md`; do not grow the current progress document with cumulative narratives.

Only mark capabilities as completed when the implementation and appropriate test evidence exist. Do not report blueprint goals or planned work as implemented. Record only an existing, verified commit as the progress baseline; never prefill a commit hash that has not been created.

## Capability Entry Points

Project-scoped opencode skills encode the repeatable workflows. Load them when the task matches:

- `it-tools-delivery` — tool/module implementation, targeted verification, and closeout.
- `it-tools-release` — release candidate, regional deployment, PWA budget, and external evidence.
- `it-tools-maintenance` — repository health audits and documentation reconciliation.

The skills are execution aids. `AGENTS.md`, `docs/development-progress.md`, and `docs/product-blueprint.md` remain authoritative; do not let a skill override a documented boundary.

## Documentation Hygiene

Keep one fact in one place:

- `AGENTS.md` owns workflow rules; `docs/development-progress.md` owns current status; `docs/product-blueprint.md` owns long-term scope; `docs/development-history.md` is append-only.
- Do not copy the same rule into multiple documents; link to the owner.
- Never hand-copy changing metrics (tool count, PWA entries/bytes, test counts). Read them from the registry, `.next/pwa-budget-report.json`, or a fresh command in the same change.
- Each tool narrative belongs in `docs/development-history.md`; `docs/development-progress.md` stays a snapshot and must not grow with per-tool logs. `docs/active-development.md` stays at 80 lines or fewer.
- Existing cumulative sections are documentation debt: when you touch them, move completed narratives to history instead of adding more.

## Continuous Development & Handoff

Treat repository state and `docs/active-development.md`, not chat history, as the continuity mechanism.

At the start of a development task:

1. Read `AGENTS.md` and `docs/active-development.md`.
2. Check `git status --short` and `git diff --stat`, then compare the working tree with the handoff before editing.
3. Read the relevant implementation files and only the necessary sections of current progress or the product blueprint.
4. Preserve and report any user changes that are not explained by the handoff; never overwrite them.

Organize feature development into modules of 3–5 related tools. By default, one
task delivers one tool vertically from contract and core logic through UI,
platform integration, targeted acceptance, documentation, and a single commit.
The phases below are an internal execution sequence, not task boundaries:

- **Contract and core logic:** public types, pure transformations, worker protocol, and unit tests.
- **UI and platform integration:** components, registry, localization, workspace integration, and component tests.
- **Tool acceptance:** targeted browser evidence for the changed tool and its direct platform contracts.
- **Module governance and closeout:** production PWA evidence, bundle and registry review, shared-code cleanup, module-level browser coverage, and progress/history maintenance.

A tool task should continue through the first three phases without waiting for user confirmation between mechanical steps. Module governance remains a separate task after 3–5 related tools because it crosses tool boundaries. A small defect may complete all necessary work in one task when it stays narrowly scoped. Stop at a safe state only for a genuine blocker, an unrelated refactor or defect, overlapping user changes that cannot be separated, or a product decision that would materially change scope. When forced to stop, update `docs/active-development.md` with the exact recovery point instead of silently expanding the task.

Keep `docs/active-development.md` at 80 lines or fewer. Update it once when a tool or module task completes, or when work is genuinely interrupted. Record the active module, tool/delivery unit, cumulative PWA budget and status, goal, success criteria, scope, locked decisions, completed work, affected working-tree areas, concise verification results, remaining work, risks, and an executable next-task objective. A PWA warning must add a module-governance item to this handoff; it does not interrupt an otherwise passing tool delivery. Do not paste raw command output or cumulative history.

After a complete tool, platform capability, or module-governance task passes its required verification, automatically create one Conventional Commit containing the implementation, tests, acceptance evidence, and final handoff update. Do not create separate commits for a tool's internal phases. Stage only files that belong to the documented delivery, preserve unrelated user changes, and report the commit in the final response. Do not commit incomplete, failing, or blocked work; leave its scoped changes uncommitted, describe them in the handoff, and keep subsequent work serial. If unrelated changes overlap a delivery file and cannot be separated safely, do not commit until the user resolves the boundary.

During a task, send concise progress updates only when a phase materially changes, a risk or blocker appears, or work runs long enough that the user would otherwise lack visibility. Do not narrate individual commands or ask the user to approve routine continuation within the agreed scope.

## Build, Test, and Development Commands

Use pnpm for dependency management and expose these standard scripts:

- `pnpm install` — install locked dependencies.
- `pnpm dev` — start the local Next.js development server.
- `pnpm build` — create the production build and catch errors.
- `pnpm lint` — run oxlint checks.
- `pnpm test` — run unit tests with Vitest.
- `pnpm registry:check` — verify tool registry, renderer, icon, feature directory, and worker consistency.
- `pnpm test:e2e` — run Playwright browser tests.
- `pnpm verify:quick` — lint, format, architecture boundaries, unit/component tests, and documentation checks.
- `pnpm verify:delivery` — quick plus deployment contract, migration ledger, and production build.
- `pnpm verify:module` — delivery plus the full production PWA suite.
- `pnpm verify:release` — module plus clean-worktree deployment and release candidate reports.
- `pnpm verify:ci` — PR CI quality sequence: lint, format, docs, architecture, coverage, production build, deployment contract, migration ledger, and release report.

The aggregate `verify:*` entry points are the default closeout commands. The
full targeted matrix is maintained in the `it-tools-delivery` skill; release
candidates use `it-tools-release`. Use `-- --dry-run` to inspect a mode without
running it.

Do not document or rely on a command until its script exists in `package.json`.

## Coding Style & Naming Conventions

Use TypeScript strict mode, two-space indentation, and automated formatting. Prefer named exports, pure functions, and explicit public types. Use `PascalCase` for components, `camelCase` for functions and variables, and kebab-case for route and feature directories, for example `src/features/tools/json-formatter/`. Keep business-specific wrappers outside `components/ui`.

## Testing Guidelines

Use Vitest for tool logic and component behavior in `*.test.ts(x)` files. Use Playwright for critical workflows in `*.spec.ts`. Cover valid, malformed, empty, and large input plus copy/download behavior. Add regression tests for bug fixes where practical.

Use layered verification:

- During development, run only affected unit, component, or browser tests.
- At a completed tool delivery, run lint, format checking, affected unit and component tests, and targeted Chromium coverage for user-facing workflows. Add one production build for route, build, public-contract, or offline-manifest changes, plus targeted mobile or production-offline coverage when the tool changes those contracts. Do not run full PWA or cross-browser governance solely because one tool completed unless its behavior changed those contracts or a hard budget failed.
- At module governance and closeout, run the production build, full PWA offline suite, module browser workflows, critical mobile coverage, and relevant bundle/registry comparisons.
- Pull-request CI remains responsible for full coverage, production build, and Chromium E2E; its quality sequence is `pnpm verify:ci`.
- Pushes to `main`, scheduled runs, and manual full runs remain responsible for the cross-browser and production PWA matrix.
- Release candidates must still satisfy the full automated, privacy, accessibility, offline, and user-trial checklist.

PWA budgets use `config/pwa-budget.json` as the single source of truth. `pnpm build`
writes `.next/pwa-budget-report.json` with current values and deltas from the
verified baseline. Target values reserve capacity for the current module, warning
values create a module-governance task, and only a hard-limit breach fails the
build. Do not reduce the existing cold-start offline tool set without an explicit
product decision.

## Commit & Pull Request Guidelines

Use Conventional Commits such as `feat: add JSON formatter` or `fix: preserve zero timestamps`. Each complete tool, platform capability, or module-governance task should produce one focused commit after verification; do not split a tool by internal development phase or mix unrelated working-tree changes into it.

Never modify `main` directly or bypass branch protection. Start each task from `main` on a short-lived branch, push that branch, and deliver changes through a pull request. Keep `main` as the only long-lived branch; delete the short-lived branch after the pull request is merged. A pull request merges only after its required checks pass and the repository owner confirms the merge.

Pull requests should explain the change, list verification commands, link issues, and include screenshots for UI changes. Call out migrations, environment variables, or privacy implications.

## Security & Privacy

Process user data in the browser whenever possible. Never log tool input, tokens, keys, or uploaded content. Document required variables in `.env.example`; keep real secrets in untracked `.env.local` files. Server-backed network tools must include validation, timeouts, rate limits, and abuse prevention.
