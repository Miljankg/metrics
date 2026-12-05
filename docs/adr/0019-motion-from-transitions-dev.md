# 0019. Take dashboard motion from transitions.dev

- Status: Accepted
- Date: 2026-12-05

## Context

The dashboard's controls moved to shadcn/ui (ADR-0018), but state changes still jumped: the period
selection, a tile's number after a filter change, the history panel opening. Hand-tuning durations
and easings per control drifts. [transitions.dev](https://transitions.dev) publishes tuned CSS
transitions with a shared motion-token scale and a `prefers-reduced-motion` guard in each one.

Its licence (2026) lets anyone, companies included, use the free transitions in their own products,
modify them and ship them; it forbids redistributing the collection as a transitions library or
motion kit. The repository licence allows transitions inside templates and starter kits only on a
paid plan, and only the transitions a template uses, with their transitions.dev comment kept; the
skill's own licence text is more permissive. This repository may later become a template (roadmap).

## Decision

- Copy four free transitions into `apps/dashboard/src/transitions.css`, with the motion tokens they
  use and the licence notice: **Tabs sliding** (period and grain controls, `Segmented`), **Number
  subtle change** (tile headline, `SubtleNumber`), **Panel reveal** (history panel, `PanelReveal`),
  and the **Menu dropdown** timing on the shadcn/ui popover (open 250 ms at 0.97, close 150 ms at
  0.99, smooth-out easing).
- Adapt them to the design: colours, radius and sizes from the dashboard tokens; a 12 px panel
  travel; the replaced digit drawn with `::before` so the text is always the current number.
- Keep every reduced-motion guard. No npm package, no CLI, no agent skill: plain CSS and small
  React components.

## Alternatives considered

- **Hand-written motion.** No licence question, but no shared scale and more tuning.
- **Motion (Framer Motion).** A JavaScript dependency (~30 KB gzipped) for effects CSS does.
- **The transitions.dev CLI or agent skill.** Pulls more than we use into the repository; the CSS is
  small enough to copy and review.

## Consequences

- No new dependency and no measurable bundle change (CSS only).
- If this repository is published as a template or starter, either keep only these transitions with
  their transitions.dev comments under a paid plan, or replace them. Re-check the terms at
  <https://transitions.dev/terms.html> then.
- Unit tests run without CSS; one end-to-end check confirms the pill lands under the chosen period.
