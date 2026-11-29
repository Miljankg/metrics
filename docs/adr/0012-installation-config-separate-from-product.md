# 0012. Keep installation config separate from the product

- Status: Accepted
- Date: 2026-11-29

## Context

This repository is both the product (pipeline, dashboard, built-in metric definitions, workflows) and
one installation of it (tracking two public repositories). The same product will later run for other
installations, such as a company organisation. If repository names, metric choices or site addresses
leak into code or workflows, every new installation means editing the product, and improving the
consumer setup later means untangling them first.

## Decision

Split the two along a single seam:

- **Installation**: `config/installation.yaml` says what is tracked: repositories per source, the
  initial history window, and optionally which metrics to show and in which order. It is the only file
  that names a tracked repository. `config/` holds installation files only (later `teams.yaml`, page
  layout).
- **Product**: `catalog/metrics/<id>.yaml` holds the built-in metric definitions; code, workflows and
  the catalog never name a tracked repository. Site origin and base path come from the GitHub Pages
  settings at build time.

A test fails the build if a tracked repository appears outside `config/`.

## Alternatives considered

- Keep `config/sources/*.yaml` next to `config/metrics/` — product and installation mixed in one
  folder, and several files to edit per installation.
- A single root `metrics.config.yaml` — simplest today, but no room for teams and pages next to it.
- Build the consumer setup now (template repository or reusable action) — premature before the
  configuration has settled; this seam is what makes it possible later.

## Consequences

- Changing what is tracked means editing one file; the next scheduled run picks it up.
- Installations cannot add their own metric definitions yet (`config/metrics/` is a later iteration).
- The schedule lives in the workflow, not the installation config, until the consumer setup is built.
