# Feature Specification: Dashboard motion

**Feature Branch**: `013-motion`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "https://github.com/Jakubantalik/transitions.dev now this." Use transitions.dev on the
dashboard, after checking its licence.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See what changed (Priority: P1)

As someone exploring the dashboard, when I change the period or a filter, the selection slides to my
choice and only the digits that changed on each tile move, rising or falling with the number, so I
notice what changed without the page jumping.

**Independent Test**: Choose **7 d**; the pill slides under it and changed digits cross-fade.

### User Story 2 — Panels and menus open smoothly (Priority: P2)

As a reader, the history panel rises into place and filter menus grow from their button, on one
shared timing scale.

**Independent Test**: Open a history and a filter menu; both animate in and settle.

### User Story 3 — Less motion when asked (Priority: P1)

As someone who set "reduce motion" in the operating system, nothing slides, blurs or cross-fades.

**Independent Test**: With reduced motion, choose another period; values change at once and no old
digit is drawn.

### Edge Cases

- A number whose length changes (38 → 2.1) fades in whole; nothing fades out.
- The text of a tile is always the current number (old digits are drawn, not written).
- The first render does not animate.

## Requirements _(mandatory)_

- **FR-001**: Segmented controls MUST slide one selection pill between segments.
- **FR-002**: Tile headline numbers MUST cross-fade only changed characters, in the direction of the
  change.
- **FR-003**: The history panel MUST reveal with a short rise, fade and blur; filter menus MUST open
  and close on the motion-token timings.
- **FR-004**: Every transition MUST be off under `prefers-reduced-motion: reduce`.
- **FR-005**: The transitions MUST keep the transitions.dev notice and be limited to the ones used
  (ADR-0019).

## Success Criteria _(mandatory)_

- **SC-001**: All unit and end-to-end tests pass; the pill ends under the chosen segment.
- **SC-002**: No new runtime dependency.
