# 0011. One Pages site: portal home, docs portal, dashboard

- Status: Accepted
- Date: 2026-11-29
- Supersedes: the URL layout in ADR-0002 (dashboard under `/metrics/`)

## Context

The repository is `Miljankg/metrics`, so its project Pages site already lives at `/metrics/`. Besides the
dashboard we want a documentation portal (architecture, decisions, roadmap, specs) with the diagrams
embedded, and an index page that ties them together. GitHub Pages for a private repo needs a paid plan,
so the repository was made public.

## Decision

- One Pages site, deployed by `.github/workflows/pages.yml` after every successful CI run on `main`:
  `/` portal home, `/docs/` docs, `/specs/` Spec Kit features, `/dashboard/` the dashboard.
- The portal is **Docusaurus 3** (`apps/portal`, React like the dashboard). It reads `docs/` and `specs/`
  in place, so GitHub and the portal render the same files. `.md` files are parsed as CommonMark, and
  broken links fail the build.
- Diagrams stay authored as diagram-design HTML in `docs/diagrams/`; `pnpm diagrams` exports each to
  `.svg` with fonts embedded, and docs embed the SVGs (they render on GitHub and in the portal).

## Alternatives considered

- Starlight / VitePress — fine portals, but need a frontmatter `title` in every doc or a copy step, and
  are not React.
- A hand-written `index.html` plus GitHub-rendered Markdown — no search, navigation or shared look.
- Mermaid diagrams — render natively, but no layout control (ADR-0001).

## Consequences

- One more app to keep building; CI runs its build, so a broken doc link fails the PR.
- Exported SVGs must be regenerated after editing a diagram's HTML (`pnpm diagrams`) and committed.
- Everything on the site — and the repository — is public.
