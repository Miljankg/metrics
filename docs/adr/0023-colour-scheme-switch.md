# 0023. Let the viewer pick light, dark or the system colour scheme

- Status: Accepted (amends 0018)
- Date: 2026-12-05

## Context

ADR-0018 kept dark mode on `prefers-color-scheme`: the tokens switched in a media query and there was
no way to choose in the dashboard. Readers asked for a switch, as modern dashboards (Linear, Vercel,
GitHub) offer one, and a dashboard on a shared screen often needs the opposite of the laptop's
setting.

## Decision

- A **Light / Dark / System** switch in the page header; **System** (the default) follows the
  operating system while the page is open.
- The dark tokens apply under a `dark` class on `<html>`; Tailwind's `dark:` variant is redefined as
  `@custom-variant dark (&:where(.dark, .dark *))`, so shadcn/ui components keep working unchanged.
- The choice is kept in `localStorage` (`metrics-theme`), not in the URL: it belongs to the viewer,
  not to a shared view. An inline script in `index.html` applies it before the first paint, so the
  page never flashes the other scheme.
- The history chart re-reads the colour tokens when the class changes.

## Alternatives considered

- **Keep the media query only.** No choice for people whose OS setting doesn't suit the screen.
- **Put the scheme in the URL.** A shared link would force the sender's scheme on the reader.
- **A theme library (next-themes).** Built for Next.js; twenty lines of our own do the same here.

## Consequences

- Components use `dark:` as before; anything that read `prefers-color-scheme` directly must read the
  class instead (the chart does, through `onSchemeChange`).
- Blocked storage (private windows) keeps the choice until the page closes.
