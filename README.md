# Engineering metrics

PR review, delivery (DORA), cycle-time and pipeline metrics for one GitHub organisation, collected on a
schedule and shown as a static dashboard on GitHub Pages.

- **Live site:** <https://miljankg.github.io/metrics/> — dashboard, docs portal, decisions and specs
- **How it works:** [`docs/architecture.md`](docs/architecture.md)
- **What's next:** [`docs/roadmap.md`](docs/roadmap.md)
- **Why it is built this way:** [`docs/adr/`](docs/adr/README.md)
- **Working on it (humans and agents):** [`AGENTS.md`](AGENTS.md)

## Quick start

```sh
pnpm install          # Node 24, pnpm 12
pnpm check            # lint + typecheck + unit tests
pnpm dev              # dashboard on http://localhost:5173
pnpm e2e              # Playwright end-to-end tests
```
