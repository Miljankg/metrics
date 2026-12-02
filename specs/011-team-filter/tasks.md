# Tasks: Team filter

- [x] T001 Generic filters over dimensions in `packages/core/src/filter.ts`; `team` dimension in
      `definition.ts`; `teams` on facts and the manifest in `manifest.ts` (+ tests)
- [x] T002 `teams:` in the installation schema with `github` and `file` sources, and the team file
      schema, in `packages/pipeline/src/config.ts` (+ tests)
- [x] T003 `TeamSource` interface, file source, GitHub source (organization teams query) and
      `collectTeams` snapshots in `packages/pipeline/src/teams/` (+ tests with a fake API)
- [x] T004 Run team collection from `metrics collect`; `GITHUB_TEAMS_TOKEN` in the CLI and
      `.github/workflows/collect.yml`
- [x] T005 `team_member` model table and `teams` per fact by membership at the fact's time; manifest
      `teams` (+ model and process tests)
- [x] T006 Declare `team` on the pull request metrics in `catalog/metrics/`; regenerate the reference
- [x] T007 Dashboard: view state, option counts and the **Team** menu generic over dimensions (+ app
      tests, e2e)
- [x] T008 This installation: `teams: { from: file }` and `config/teams.yaml` from the projects'
      published teams
- [x] T009 ADR-0017, `docs/architecture.md`, roadmap M10, user guide (how-to, references, glossary)
