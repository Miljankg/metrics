# Tasks: Weekly docs refresh

- [x] T001 Write the procedure and style guide as a project skill in `.claude/skills/docs-refresh/`
- [x] T002 Add `.github/workflows/docs-refresh.yml`: schedule + dispatch, credential and open-PR
      guards, scope check, verify, pull request, CI dispatch
- [x] T003 Let CI run on `workflow_dispatch` in `.github/workflows/ci.yml`
- [x] T004 Record the decision in `docs/adr/0016-agent-refreshes-the-user-guide.md`
- [x] T005 Point `AGENTS.md`, `docs/architecture.md` and the guide's agent section at the skill
- [ ] T006 Add the API secret, allow Actions to open pull requests, run once by hand and review
