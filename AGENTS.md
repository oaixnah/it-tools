# Repository Guidelines

## Project Structure & Module Organization

Build this minimal scaffold as a Next.js App Router application using TypeScript and shadcn/ui. Keep routes in `src/app/`, primitives in `src/components/ui/`, layouts in `src/components/layout/`, and tool code in `src/features/tools/<tool-name>/`. Put transformations and the tool registry in `src/lib/tools/`, workers in `src/workers/`, static files in `public/`, and end-to-end tests in `e2e/`.

Default to Server Components. Add `"use client"` only for interactive or browser-only code. Keep conversion logic independent of React so it can be tested and reused.

## Product Planning & Progress

Treat `docs/product-blueprint.md` as the source of truth for long-term product scope and acceptance expectations. Treat `docs/development-progress.md` as the source of truth for the current implementation status, near-term development track, known issues, and roadmap.

Before starting feature work, read the relevant sections of both documents and follow the current development track unless the user explicitly changes the priority. When a change completes a tool, platform capability, or milestone, update `docs/development-progress.md` in the same change: revise the affected status, quality baseline, known issues, and update log as applicable.

Only mark capabilities as completed when the implementation and appropriate test evidence exist. Do not report blueprint goals or planned work as implemented. Record only an existing, verified commit as the progress baseline; never prefill a commit hash that has not been created.

## Build, Test, and Development Commands

Use pnpm for dependency management and expose these standard scripts:

- `pnpm install` — install locked dependencies.
- `pnpm dev` — start the local Next.js development server.
- `pnpm build` — create the production build and catch errors.
- `pnpm lint` — run oxlint checks.
- `pnpm test` — run unit tests with Vitest.
- `pnpm test:e2e` — run Playwright browser tests.

Do not document or rely on a command until its script exists in `package.json`.

## Coding Style & Naming Conventions

Use TypeScript strict mode, two-space indentation, and automated formatting. Prefer named exports, pure functions, and explicit public types. Use `PascalCase` for components, `camelCase` for functions and variables, and kebab-case for route and feature directories, for example `src/features/tools/json-formatter/`. Keep business-specific wrappers outside `components/ui`.

## Testing Guidelines

Use Vitest for tool logic and component behavior in `*.test.ts(x)` files. Use Playwright for critical workflows in `*.spec.ts`. Cover valid, malformed, empty, and large input plus copy/download behavior. Add regression tests for bug fixes where practical.

## Commit & Pull Request Guidelines

Git history contains only `init`, so no convention exists yet. Use Conventional Commits such as `feat: add JSON formatter` or `fix: preserve zero timestamps`. Pull requests should explain the change, list verification commands, link issues, and include screenshots for UI changes. Call out migrations, environment variables, or privacy implications.

## Security & Privacy

Process user data in the browser whenever possible. Never log tool input, tokens, keys, or uploaded content. Document required variables in `.env.example`; keep real secrets in untracked `.env.local` files. Server-backed network tools must include validation, timeouts, rate limits, and abuse prevention.
