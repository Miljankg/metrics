# Deployments and failures

DORA's metrics need to know when you deployed and when a deployment failed. GitHub has no deployment
or incident record that every project keeps, so this product derives both from releases and reverts.
This page explains the rules and what they miss.

![Two timelines, releases above and pull requests below. Release v1.4.0 ships PR 6. PR 7, a revert of PR 6, is merged within 7 days, which marks v1.4.0 as a failed deployment. Release v1.5.0 ships the revert: it ends the failed deployment recovery time and counts as rework. Release v1.6.0 is an ordinary deployment.](../../diagrams/deployments-and-failures.svg)

## What counts as a deployment

A **deployment** is a published GitHub release that is:

- not a draft and not a prerelease;
- on the main line: a release whose version is lower than one already published (a backport such as
  `v7.3.8` after `v8.3.7`) does not count;
- one of the product's own releases, when the installation sets a tag pattern
  ([`releaseTags`](../reference/installation-config.md));
- the first of a burst: releases of one repository published within 15 minutes count as one
  deployment (monorepos release many packages at once).

A pull request is **deployed** by the first deployment of its repository at or after its merge, if it
was merged into the default branch.

## What counts as a failure

| Term                  | Rule                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| **Revert**            | A merged PR whose title starts with "Revert" (GitHub's revert button, `revert:` or hand-written) |
| **Failed deployment** | A deployment that shipped a PR which was reverted within 7 days after the deployment             |
| **Recovery**          | The first later deployment that ships such a revert                                              |
| **Rework deployment** | A deployment that ships a revert, unless the reverted PR is known and had not been released yet  |

A change reverted before it was released never failed in production, so it does not count.

## The metrics built on these rules

| Metric                          | Is                                                              |
| ------------------------------- | --------------------------------------------------------------- |
| Deployment frequency            | Deployments per week, over the period                           |
| Change fail rate                | Share of deployments that failed                                |
| Failed deployment recovery time | Median time from a failed deployment to its recovery deployment |
| Deployment rework rate          | Share of deployments that were rework                           |

## What the rules miss

- **Fix-forward.** A failure fixed by a new patch instead of a revert is invisible, so change fail
  rate is a lower bound. A team that never reverts shows 0%.
- **Releases are not deployments everywhere.** For a library, a release is what users get. For a
  service deployed continuously, releases may not match deployments; GitHub's Deployments API or an
  incident source would be better (on the roadmap).
- **The 7-day window** is a choice: a revert after 7 days is treated as a later decision, not a
  failure of that deployment.

## Related

- [ADR-0014](../../adr/0014-deployments-and-failures-from-github.md): why these rules.
- [DORA metrics](https://dora.dev/guides/dora-metrics/)
