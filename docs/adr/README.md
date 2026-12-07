# Architecture Decision Records

One file per decision, [MADR](https://adr.github.io/madr/) style, never edited after acceptance —
a changed decision gets a new ADR that supersedes the old one. Template: [`template.md`](template.md).

| #                                                         | Decision                                                                    | Status                                     |
| --------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------ |
| [0001](0001-record-decisions.md)                          | Record decisions as ADRs; build features with Spec Kit                      | Accepted                                   |
| [0002](0002-static-hosting-github-pages.md)               | Static hosting on GitHub Pages, no server                                   | Accepted (layout superseded by 0011)       |
| [0003](0003-typescript-monorepo.md)                       | One TypeScript monorepo for pipeline and dashboard                          | Accepted                                   |
| [0004](0004-metric-definitions-over-generic-model.md)     | Metrics are config definitions over a generic model fed by source adapters  | Accepted                                   |
| [0005](0005-storage-layout.md)                            | Raw NDJSON on a data branch; model and facts as rebuilt Parquet             | Accepted                                   |
| [0006](0006-duckdb-pipeline-and-browser.md)               | DuckDB in the pipeline and DuckDB-WASM in the browser                       | Accepted (browser part superseded by 0013) |
| [0007](0007-scheduled-pull-collection.md)                 | Scheduled pull collection; push ingestion deferred                          | Accepted                                   |
| [0008](0008-utc-storage-local-display.md)                 | Store UTC, display in the viewer's time zone                                | Accepted                                   |
| [0009](0009-frontend-and-tooling-stack.md)                | Frontend and tooling stack for agentic development                          | Accepted                                   |
| [0010](0010-conventional-commits.md)                      | Conventional Commits with an explanatory body, enforced by commitlint       | Accepted (amended by 0027)                 |
| [0011](0011-site-layout-and-docs-portal.md)               | One Pages site: portal home, docs portal, dashboard                         | Accepted                                   |
| [0012](0012-installation-config-separate-from-product.md) | Keep installation config separate from the product                          | Accepted                                   |
| [0013](0013-browser-aggregation-in-typescript.md)         | Aggregate in TypeScript in the browser; view state in the URL               | Accepted (supersedes 0006 browser part)    |
| [0014](0014-deployments-and-failures-from-github.md)      | Derive deployments from releases and failures from reverts                  | Accepted                                   |
| [0015](0015-benchmark-tiers-in-definitions.md)            | Rate metrics against published benchmark tiers in their definitions         | Accepted                                   |
| [0016](0016-agent-refreshes-the-user-guide.md)            | Let an agent refresh the user guide weekly, through a reviewed pull request | Accepted                                   |
| [0017](0017-pluggable-team-sources.md)                    | Read team membership through pluggable sources and keep its history         | Accepted                                   |
| [0018](0018-shadcn-ui-components.md)                      | Build dashboard controls from shadcn/ui                                     | Accepted                                   |
| [0019](0019-motion-from-transitions-dev.md)               | Take dashboard motion from transitions.dev                                  | Accepted                                   |
| [0020](0020-split-and-breakdown-in-definitions.md)        | One tile per value and timed parts as definition fields                     | Accepted                                   |
| [0021](0021-dimensions-declared-by-definitions.md)        | Filters declared by definitions, with per-tile defaults                     | Accepted                                   |
| [0022](0022-global-and-section-filters.md)                | Global filters in the header, section filters in each section               | Accepted                                   |
| [0023](0023-colour-scheme-switch.md)                      | Let the viewer pick light, dark or the system colour scheme                 | Accepted (amends 0018)                     |
| [0024](0024-groups-headlines-and-stages.md)               | Headed groups with a headline tile; stages in definitions                   | Accepted                                   |
| [0025](0025-metric-pages.md)                              | A page per metric, its parts following from the definition                  | Accepted                                   |
| [0026](0026-rules-as-checks.md)                           | Enforce hard rules and docs with checks; give agents real data              | Accepted                                   |
| [0027](0027-linear-history.md)                            | Keep main linear: rebase or squash pull requests, never merge commits       | Accepted                                   |
