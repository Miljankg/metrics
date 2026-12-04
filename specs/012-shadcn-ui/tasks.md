# Tasks: Dashboard controls on shadcn/ui

- [x] T001 `shadcn init` and `shadcn add popover checkbox input toggle-group` in `apps/dashboard`;
      `@/` alias in `tsconfig.json` and `vite.config.ts`; CSS-only packages as dev dependencies
- [x] T002 Tokens under shadcn/ui names with the mockup's light and dark values in
      `apps/dashboard/src/index.css`; app classes and `HistoryChart.tsx` moved to the new names
- [x] T003 [US2] `Segmented` radio group in `apps/dashboard/src/components/Segmented.tsx` (+ tests);
      period and grain controls use it
- [x] T004 [US1] `MultiSelect` on Popover, Checkbox and Input; Buttons for **Clear filters**,
      **Close** and **Show history**; Inputs for the date fields
- [x] T005 Tests: app, history and e2e tests query the period and grain as radios; ResizeObserver stub
      in `src/test/setup.ts`; Biome knows `Input` and `Checkbox`
- [x] T006 Screenshots in light, dark and at phone width; bundle size checked (SC-002, SC-003)
- [x] T007 ADR-0018, ADR index, `docs/architecture.md`, `AGENTS.md`, dashboard reference (keyboard)
