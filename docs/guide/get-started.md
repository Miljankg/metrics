# Get started

In about ten minutes you will read your team's delivery on the live dashboard: how long pull requests
take, where they wait, how often you ship, and how that compares with published benchmarks. You need
only a browser.

## 1. Open the dashboard

Go to <https://miljankg.github.io/metrics/dashboard/>.

At the top you see which repositories are tracked (here `vitejs/vite` and `withastro/astro`) and,
on the right, **Data as of** with the time of the last collection in your time zone. Data is
collected twice a day, so it is at most about 12 hours old.

Below are two groups of tiles: **LinearB** (pull requests and cycle time) and **DORA** (software
delivery).

## 2. Read one tile

Find the **Pickup time** tile. It answers "how long does a pull request wait for its first review?"
The numbers below are an example; yours will differ, since data refreshes twice a day.

![The Pickup time tile: 38 h, a four-step tier scale with the last step marked, "Needs improvement · LinearB · P75 10.7 d", "Median · last 30 days · based on 238 PRs", "↑ 87% vs previous 30 days", then Definition, a link to LinearB's definition and Show history.](img/tile-pickup-time.png)

Read it from top to bottom:

1. **38 h** is the headline: the median pickup time of the last 30 days.
2. **Needs improvement · LinearB · P75 10.7 d** is the tier. LinearB rates the 75th percentile of
   pickup time, which here is 10.7 days, against its benchmark scale. The marked step shows where
   that falls; see [Benchmark tiers](concepts/tiers.md).
3. **Median · last 30 days · based on 238 PRs** says how the number is computed and from how many
   pull requests.
4. **↑ 87% vs previous 30 days** compares with the 30 days before. Red means worse, green better.
5. **Definition** opens the exact definition and the tier scale, and the link under it goes to
   LinearB's own definition.

## 3. Change the period

Above the tiles, choose **90 d**. Every tile now covers the last 90 days and compares with the 90
days before. Then choose **Custom** and pick, for example, the first and last day of last month: the
tiles follow the range. Choose **30 d** to go back.

## 4. Open a history chart

On the **Cycle time / change lead time** tile, select **Show history**. A chart opens right below the
tile with one point per day. Switch to **Week** for a calmer line. **Table** under the chart shows the
same values as numbers. Select **Close** when you are done.

## 5. Filter by repository and PR label

Open **Repository: All** and select one repository. Every tile now counts only that repository. Then
open **PR label: All** and pick a label: the DORA tiles say **Not filtered by PR label**, because
deployments have no pull request labels. Select **Clear** in each menu to see everything again.

## 6. Share what you see

The address bar now holds your choices, for example
`…/dashboard/?period=90&repo=vitejs%2Fvite&metric=cycle_time&grain=week`. Copy it and send it: the
link opens the same view.

## What you learned

- A tile shows a headline number, how it was computed, how it compares with the previous period and,
  for most metrics, a benchmark tier.
- The period, filters and the open chart apply to every tile and live in the URL.

## Next steps

- [Find a bottleneck](how-to/find-a-bottleneck.md) in your cycle time.
- [Cycle time and its phases](concepts/cycle-time.md) explains what each phase measures.
- [Dashboard reference](reference/dashboard.md) lists every control and message.
