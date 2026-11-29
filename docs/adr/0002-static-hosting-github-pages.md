# 0002. Static hosting on GitHub Pages, no server

- Status: Accepted (URL layout superseded by [0011](0011-site-layout-and-docs-portal.md))
- Date: 2026-11-29

## Context

There is nowhere to host a server or database; only GitHub is available. The data is not sensitive.

## Decision

Serve the dashboard as a static site from GitHub Pages, deployed by GitHub Actions
(`upload-pages-artifact` + `deploy-pages`). The dashboard lives under `/metrics/` so the same Pages site
can host other content. Every deploy publishes the complete site.

## Alternatives considered

- Branch-based Pages (`gh-pages`) with per-folder writes — unnecessary once one workflow builds everything.
- Grafana or a hosted BI tool — needs a server or a paid service.

## Consequences

- No backend: all interactivity (filters, periods) runs in the browser.
- Pages is public on non-Enterprise plans; accepted.
- "Live" means as fresh as the last scheduled run.
