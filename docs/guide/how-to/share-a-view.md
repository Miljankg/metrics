# Share a view

Use this guide to send someone a link that opens the dashboard exactly as you see it.

## Steps

1. Set the period, filters and, if you want, open a history chart.
2. Copy the address from the browser's address bar.
3. Send it. Whoever opens it sees the same period, filters and chart.

The link carries your choices as URL parameters, for example:

```text
https://miljankg.github.io/metrics/dashboard/?period=90&repo=vitejs%2Fvite&metric=pickup_time&grain=week
```

Numbers can still differ slightly between the time you copy the link and the time it is opened: a
preset period ends "now", and new data arrives twice a day. For a fixed window, use a custom date
range (`from` and `to`).

## Related

- [URL parameters](../reference/dashboard.md#url-parameters)
