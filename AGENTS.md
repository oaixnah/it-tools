# Repository Guidelines

## Project Structure & Module Organization

Build this minimal scaffold as a Next.js App Router application using TypeScript and shadcn/ui. Keep routes in `src/app/`, primitives in `src/components/ui/`, layouts in `src/components/layout/`, and tool code in `src/features/tools/<tool-name>/`. Put transformations and the tool registry in `src/lib/tools/`, workers in `src/workers/`, static files in `public/`, and end-to-end tests in `e2e/`.

Default to Server Components. Add `"use client"` only for interactive or browser-only code. Keep conversion logic independent of React so it can be tested and reused.

## Build, Test, and Development Commands

The application has not been initialized yet. Once `package.json` is added, expose these standard scripts and run them through npm:

- `npm install` — install locked dependencies.
- `npm run dev` — start the local Next.js development server.
- `npm run build` — create the production build and catch errors.
- `npm run lint` — run ESLint checks.
- `npm run test` — run unit tests with Vitest.
- `npm run test:e2e` — run Playwright browser tests.

Do not document or rely on a command until its script exists in `package.json`.

## Coding Style & Naming Conventions

Use TypeScript strict mode, two-space indentation, and automated formatting. Prefer named exports, pure functions, and explicit public types. Use `PascalCase` for components, `camelCase` for functions and variables, and kebab-case for route and feature directories, for example `src/features/tools/json-formatter/`. Keep business-specific wrappers outside `components/ui`.

## Testing Guidelines

Use Vitest for tool logic and component behavior in `*.test.ts(x)` files. Use Playwright for critical workflows in `*.spec.ts`. Cover valid, malformed, empty, and large input plus copy/download behavior. Add regression tests for bug fixes where practical.

## Commit & Pull Request Guidelines

Git history contains only `init`, so no convention exists yet. Use Conventional Commits such as `feat: add JSON formatter` or `fix: preserve zero timestamps`. Pull requests should explain the change, list verification commands, link issues, and include screenshots for UI changes. Call out migrations, environment variables, or privacy implications.

## Security & Privacy

Process user data in the browser whenever possible. Never log tool input, tokens, keys, or uploaded content. Document required variables in `.env.example`; keep real secrets in untracked `.env.local` files. Server-backed network tools must include validation, timeouts, rate limits, and abuse prevention.
