# 0014. Derive deployments from releases and failures from reverts

- Status: Accepted
- Date: 2026-11-30

## Context

DORA's metrics and LinearB's deploy and cycle time need two facts that pull-request data doesn't
contain:

- **when a change reached production**, and
- **when a deployment failed**.

The tracked repositories are open-source libraries. They have no GitHub Deployments and no incident
tracker. They do publish GitHub releases (vite: 747, astro: 3,467), including backports from
maintenance branches, prereleases, and monorepo bursts of many package releases at once.

## Decision

- **A production deployment is a GitHub release** that:
  - is published, and is neither a draft nor a prerelease;
  - is on the main line: its version is not lower than an earlier stable release of the same package
    (a lower version is a backport);
  - is grouped with other releases of the same repository published within 15 minutes, which count
    as one deployment.

  A merged PR into the default branch is deployed by the first such deployment at or after its merge.
- **A failed deployment** is one that shipped a pull request that was reverted within 7 days after the
  deployment. A revert is a merged PR whose title starts with "revert". It links to the original by
  `Revert "<title>"`, or by `#number` in its title.
  - **Recovery** is the first later deployment that ships the revert.
  - **Rework** is a deployment that ships a revert of released work. A revert that can't be linked
    also counts.
- **This is source-specific mapping** (`sources/github/releases.ts`) plus derived columns in the
  generic model. Definitions only see `deployment` and the PR's `deployed_at`, `is_revert` and
  `reverts_pull_request_key`, so a different source can feed the same entities.

## Alternatives considered

- **The GitHub Deployments API.** It's the right source for services that deploy through it, and
  empty for these repositories. It will be added as a second mapping into the same `deployment`
  entity, chosen per installation.
- **Merge = deployment** (continuous deployment). That makes deploy time always 0 and deployment
  frequency equal to merge frequency, which is wrong for released libraries.
- **Incidents from issues labelled "regression" or "incident".** Labels differ per repository. This
  belongs in the installation config, later.

## Consequences

- **Monorepo releases.** Any package release counts as a deployment of the whole repository: a
  `create-vite` release "ships" a vite core change merged before it. A per-repository release-tag
  filter in the installation config would fix this (backlog).
- **Failure detection is conservative.** It finds failures only where a released change was
  reverted by a linkable PR. Fix-forward patches are invisible, so change fail rate is a lower bound.
- **Release history.** All releases must be collected, which costs about 90 points the first time.
