# Filter the dashboard

Use this guide to show numbers for some repositories, pull request labels, teams or pipeline triggers only.

## Where the filters are

| Filters                 | Where                                                | Apply to                        |
| ----------------------- | ---------------------------------------------------- | ------------------------------- |
| Period, **Repository**  | The header, labelled **All sections**; stays in view | Every tile                      |
| **PR label**, **Team**  | The **Delivery** section's header (**This section**) | Pull request and delivery tiles |
| **Trigger**, **Branch** | The **CI pipelines** section's header                | Pipeline tiles                  |

A tile counts what the header's filters and its own section's filters allow. **Clear** next to a row
of filters resets that row only. The header's links jump to a section; the one you are reading is
highlighted.

## Filter by repository

1. Open **Repository: All**.
2. Select one or more repositories. Type in the search field to find one in a long list, or use
   **↑** / **↓** and **Enter**. **Select all** picks every repository the search shows.
3. Close the menu. Every tile counts only items from the selected repositories.

## Filter by PR label

The **PR label** filter uses the labels on the pull requests in GitHub, as they were at the last
collection.

1. Open **PR label: All**.
2. Select one or more labels. Choose **No label** for pull requests without any label.
3. Close the menu.

Several labels mean _any of_ them: a pull request with two selected labels counts once.

## Filter by team

The **Team** menu appears when the installation has teams (see [Set up teams](set-up-teams.md)). A
pull request counts for the teams its author was in when it counts.

1. Open **Team: All**.
2. Select one or more teams. Choose **No team** for pull requests by people in no team.
3. Close the menu.

Someone in two selected teams counts once.

## Filter pipelines by trigger and branch

Pipeline tiles can be filtered by what started a run, and then by the branch it was about. The two
menus work together: the **Branch** menu lists only the branches of the triggers you picked.

1. Open **Trigger: All** and select, for example, **Pull request**.
2. Open **Branch: All**. For pull requests it lists the branches they target (`main`, `next`, …);
   type to search a long list. Select one or more.
3. Close the menu.

| Trigger                 | Branch means                     |
| ----------------------- | -------------------------------- |
| Merge to default branch | the default branch               |
| Pull request            | the branch the PR targets        |
| Merge queue             | the branch the queue merges into |
| Push to other branch    | the branch pushed to             |
| Release                 | the tag                          |
| Scheduled, Manual       | the branch it ran on             |

Until you pick a trigger, the pipelines show their default trigger, and the menu says so: **Trigger:
Merge to default branch (default)**. A selected value
that has no items under your other filters stays in its menu, so you can untick it.

## Clear a filter

Open the menu and select **Clear**.

## When a tile ignores a filter

Some metrics cannot be split by every filter. Deployments, for example, have no PR labels or authors. Such a
tile shows all its items and says **Not filtered by PR label** (or **by team**, **by trigger**, …). The
[Metrics reference](../reference/metrics.md) lists the filters of every metric.

## Related

- [Share a view](share-a-view.md): filters are part of the link.
