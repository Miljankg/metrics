# 0009. Frontend and tooling stack for agentic development

- Status: Accepted
- Date: 2026-11-29

## Context

The repository is developed mostly by coding agents. They need fast, deterministic feedback (one command
that says pass/fail), strict types, and written rules. Versions below were current on npm on 2026-11-29.

## Decision

| Concern                | Choice                                                                                                                | Why                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| UI                     | React 19.3, Vite 8 (Rolldown), `@vitejs/plugin-react` 6                                                               | Standard SPA stack; static output for Pages                   |
| Styling                | Tailwind CSS 4 with the mockup's design tokens; shadcn/ui when components are needed                                  | Agents write Tailwind fluently; tokens keep the approved look |
| Charts                 | Apache ECharts 6 (from M3)                                                                                            | Crosshair, zoom, threshold bands, scatter per item            |
| Language               | TypeScript 7 (native compiler — fast typecheck for hooks), strict + `noUncheckedIndexedAccess` + `erasableSyntaxOnly` | Fast, strict feedback                                         |
| Lint + format          | Biome 2 (one tool)                                                                                                    | One fast command; auto-fix                                    |
| Unit / component tests | Vitest 5 + Testing Library (jsdom)                                                                                    | Vite-native, one runner for all packages (`test.projects`)    |
| End-to-end             | Playwright 1.65; Playwright MCP for agents to look at the app                                                         | Real browser checks per slice                                 |
| Package manager        | pnpm 12 workspaces (build scripts blocked by default; allow-listed)                                                   | Fast, strict, safer installs                                  |
| Git hooks              | Lefthook (pre-commit: Biome on staged; pre-push: `pnpm check`)                                                        | Same gates locally as in CI                                   |
| Agent setup            | `AGENTS.md` + `CLAUDE.md`; Claude Code hooks: format on edit, `pnpm check` on stop                                    | Rules agents can't skip                                       |
| CI                     | GitHub Actions: `pnpm check`, build, e2e on every PR                                                                  |                                                               |

Added later, when a slice needs them: TanStack Router (pages, URL state — M5/M11), DuckDB-WASM (M1/M3),
shadcn/ui components, ECharts.

## Alternatives considered

- ESLint + Prettier — more plugins, slower, two tools. oxlint/oxfmt — promising, Biome is more settled.
- Next.js / TanStack Start — server features we can't use on Pages.
- Jest — slower, separate config from Vite.
- Storybook — useful later for the tile/chart components; not needed for the first slices.

## Consequences

TypeScript 7 and Vite 8 are recent majors; if a tool lags, pin and note it here in a superseding ADR.
