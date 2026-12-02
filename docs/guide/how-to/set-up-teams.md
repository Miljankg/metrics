# Set up teams

Use this guide to add a **Team** filter to the dashboard, so each team can see how its own pull
requests flow. You choose where membership comes from: your GitHub organization's teams, or a list
you keep in the repository.

A pull request counts for the teams its author belonged to when it counts (for example, at its
first review for **Pickup time**). Each collection records the membership when it changes, so when
someone moves to another team, their earlier pull requests stay with the old team.

## Before you start

| Source   | You need                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `github` | A token of an organization member with the `read:org` scope, or a GitHub App with organization **Members: read** access. Outsiders see no teams. |
| `file`   | The GitHub logins of each team's members                                                                                                         |

## Steps

### Use your GitHub organization's teams

1. Add this to `config/installation.yaml`. Leave out `only` to use every team you can see; list
   team names or slugs to limit it.

   ```yaml
   teams:
     from: github
     org: your-org
     only: [frontend, platform]
   ```

2. Store the token as the repository secret `METRICS_TEAMS_TOKEN`:

   ```bash
   gh secret set METRICS_TEAMS_TOKEN
   ```

3. Commit the change and open a pull request. After it is merged, the next collection records the
   teams. To collect now, run the **Collect** workflow by hand (see
   [Refresh data](refresh-data.md)).

### Use a list you keep

1. Create `config/teams.yaml` with each team's GitHub logins:

   ```yaml
   Frontend:
     - alice
     - bob
   Platform:
     - carol
   ```

2. Point `config/installation.yaml` at it. The path is relative to the installation file.

   ```yaml
   teams:
     from: file
     file: teams.yaml
   ```

3. Commit both files, open a pull request and merge it. The next collection records the teams.

To change a team later, edit the list. The change applies from the next collection on.

## Check the result

After the next collection and deploy, the dashboard shows a **Team** menu next to **PR label**. Select
a team: pull request tiles count only its members' pull requests, and deployment tiles say
**Not filtered by team**.

| Symptom                                       | Cause and fix                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| No **Team** menu                              | No membership recorded yet: wait for the next collection, or run **Collect** by hand              |
| **Collect** fails with "No teams readable"    | The token doesn't belong to an organization member or lacks `read:org`; set `METRICS_TEAMS_TOKEN` |
| Someone's pull requests are under **No team** | Their login isn't in any team, or is misspelled in `config/teams.yaml` (case doesn't matter)      |

## Related

- [Filter the dashboard](filter-the-dashboard.md): use the **Team** menu.
- [Installation config reference](../reference/installation-config.md): every `teams` field.
- [Using metrics well](../concepts/using-metrics-well.md): look at how work flows, don't rank teams.
