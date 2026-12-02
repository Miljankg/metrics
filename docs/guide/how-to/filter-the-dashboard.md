# Filter the dashboard

Use this guide to show numbers for some repositories or labels only.

## Filter by repository

1. Open **Repository: All**.
2. Select one or more repositories. Type in the search field to find one in a long list.
3. Close the menu. Every tile counts only items from the selected repositories.

## Filter by label

1. Open **Label: All**.
2. Select one or more labels. Choose **(no label)** for pull requests without any label.
3. Close the menu.

Several labels mean _any of_ them: a pull request with two selected labels counts once.

## Clear a filter

Open the menu and select **Clear**.

## When a tile ignores a filter

Some metrics cannot be split by every filter. Deployments, for example, have no labels. Such a tile
shows all its items and says **Not filtered by label** (or **by repository**). The
[Metrics reference](../reference/metrics.md) lists the filters of every metric.

## Related

- [Share a view](share-a-view.md): filters are part of the link.
