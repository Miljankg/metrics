# Filter the dashboard

Use this guide to show numbers for some repositories, pull request labels or teams only.

## Filter by repository

1. Open **Repository: All**.
2. Select one or more repositories. Type in the search field to find one in a long list.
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

## Clear a filter

Open the menu and select **Clear**.

## When a tile ignores a filter

Some metrics cannot be split by every filter. Deployments, for example, have no PR labels or authors. Such a
tile shows all its items and says **Not filtered by PR label** (or **by team**, or **by repository**). The
[Metrics reference](../reference/metrics.md) lists the filters of every metric.

## Related

- [Share a view](share-a-view.md): filters are part of the link.
