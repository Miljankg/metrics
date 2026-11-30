# Quickstart: validate M6

```sh
export GITHUB_TOKEN=$(gh auth token)
pnpm metrics collect     # first run after 006: re-collects PR history once, collects all releases
pnpm metrics process
pnpm dev
```

## Expected

- **LinearB group:** cycle time / change lead time, coding, pickup, review and deploy time, PR size,
  merge frequency, review depth and PRs merged without review.
- **DORA group:** deployment frequency, change fail rate, failed deployment recovery time and
  deployment rework rate.
- **On each tile:** a "Definition" section and a link to the LinearB or DORA page.

## Results — 2026-11-30 (local, last 30 days, both repositories)

- **Collection**:
  - The releases query first failed: `Release.author` is a `User` and can't take the `Actor`
    fragments. After the fix it collected 747 + 3,467 releases in 19 s.
  - The schema-version re-collection of PRs took about 3 minutes, at 3 points per page.
- **Values**:

  | Metric                    | Value                                                                                    |
  | ------------------------- | ---------------------------------------------------------------------------------------- |
  | Cycle time                | 6.9 d                                                                                    |
  | Coding time               | 7 min                                                                                    |
  | Pickup time               | 29 h (22 h under the M1 definition; now includes comments and PRs merged without review) |
  | Review time               | 6 min                                                                                    |
  | Deploy time               | 44 h                                                                                     |
  | PR size                   | 66 lines                                                                                 |
  | Merge frequency           | 194                                                                                      |
  | Review depth              | 1.0                                                                                      |
  | PRs merged without review | 42                                                                                       |
  | Deployments               | 15                                                                                       |
  | Change fail rate          | 0%                                                                                       |
  | Rework rate               | 0% (5% over 90 days)                                                                     |

- **SC-002 REST spot check**: three PRs (`vitejs/vite#23486`, `vitejs/vite#24207`,
  `withastro/astro#18085`) match on size, coding time, deploy time and cycle time. The release lists
  were read independently through REST.
- **Revert check**:
  - There are 6 revert PRs in 180 days. 3 link to their originals, and all 3 were reverted before
    release, so no failed deployments.
  - The other 3 are unlinked and mark rework deployments.
  - Two bugs were found and fixed on the way: a revert merged before the release had counted as a
    failure with 0 h recovery, and the `#number` regex lost its backslash in the TypeScript template.

## Results after revision R6 — 2026-11-30 (last 30 days, both repositories)

| Metric                                | Value    | Metric                    | Value                    |
| ------------------------------------- | -------- | ------------------------- | ------------------------ |
| Cycle time / change lead time         | 8.6 d    | Merge frequency           | 6.3 per day              |
| Coding time                           | 7 min    | Review depth              | 1.4 (was 1.0)            |
| Pickup time (reviewed PRs)            | 38 h     | PRs merged without review | 22% (vite 32%, astro 5%) |
| Review time (reviewed PRs)            | 40 min   | Deployment frequency      | 3.2 per week             |
| Deploy time (vite core releases only) | 2.3 d    | Change fail rate / rework | 0% / 0%                  |
| PR size                               | 66 lines |                           |                          |

The review-depth REST checks now match (`withastro/astro#18432` = 2, `#18554` = 1).
