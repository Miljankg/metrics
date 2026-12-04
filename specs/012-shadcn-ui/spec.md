# Feature Specification: Dashboard controls on shadcn/ui

**Feature Branch**: `012-shadcn-ui`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "Can I use shadcn in my own org? If so, make it." Follows an evaluation of a paid block
registry built on shadcn/ui; shadcn/ui itself is MIT-licensed, so it is safe in a public repository
and in a template other teams copy.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Controls that behave like a polished app (Priority: P1)

As someone reading the dashboard, the period, grain and filter controls look and respond consistently
(hover, focus ring, selected state, open menu) in light and dark mode, so the page feels like one
product.

**Independent Test**: Open the dashboard in light and dark mode; the period control, the filter
menus, **Clear filters**, **Show history**, the grain control and **Close** share one style and show a
visible focus ring from the keyboard.

### User Story 2 — Keyboard and screen reader use (Priority: P1)

As a keyboard or screen reader user, the period and grain controls are radio groups (arrow keys move,
Space chooses), and a filter menu is a dialog that closes on Escape or an outside click and returns
focus to its button.

**Independent Test**: Tab to the period control, press the right arrow and Space; the period changes.
Open a filter menu, press Escape; focus is back on its button.

### User Story 3 — Future components come from one place (Priority: P2)

As a developer or agent, I add a component with `shadcn add` and it picks up the dashboard's colours,
radius and dark mode without extra work.

**Independent Test**: `components.json` exists in `apps/dashboard`; the colour tokens use shadcn/ui
names; a newly added component renders in the dashboard's colours.

### Edge Cases

- Choosing the selected period or grain again keeps it selected (a radio group never empties).
- Choosing **Custom** while a custom range is shown keeps that range.
- Long filter lists keep their search box; an option count never becomes part of a checkbox's name.
- Dark mode still follows the operating system; there is no separate toggle.
- The tiles, tier bars, history chart and the tile–panel outline keep their look (dataviz work).

## Requirements _(mandatory)_

- **FR-001**: The dashboard MUST use shadcn/ui components (Radix primitives) for its buttons, filter
  menus, checkboxes, inputs and segmented controls.
- **FR-002**: The colour tokens MUST use shadcn/ui names (`background`, `foreground`, `primary`,
  `muted-foreground`, `border`, …), keep the approved values in light and dark mode, and keep the
  extra tokens the dashboard needs (`ink-2`, `grid`, `good`, `bad`, tier status colours).
- **FR-003**: The period and grain controls MUST be radio groups with arrow-key navigation.
- **FR-004**: Filter menus MUST keep their behaviour: summary in the button, checkboxes, search over
  8 options, **Clear**, Escape and outside click close, focus returns to the button.
- **FR-005**: URLs, filters, counts and tile content MUST not change.

## Success Criteria _(mandatory)_

- **SC-001**: All unit and end-to-end tests pass, with the period and grain controls queried as
  radios.
- **SC-002**: Light, dark and phone-width screenshots show the same layout as before, with no
  horizontal scroll at 390 px.
- **SC-003**: The first-load JavaScript grows by no more than 50 KB gzipped.

## Assumptions

- shadcn/ui (MIT), Radix UI (MIT), `cn` (MIT), class-variance-authority (Apache-2.0) and
  lucide-react (ISC) allow use in a public repository, commercially and in templates.
- Paid block registries (for example Efferd) are out of scope: their free-block licence forbids
  republishing blocks as a template or starter, which this repository may become.
