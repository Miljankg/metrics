# Get started

In about ten minutes you will read your team's delivery on the live dashboard: how long pull requests
take, where they wait, how often you ship, and how that compares with published benchmarks. You need
only a browser.

## 1. Open the dashboard

Go to <https://miljankg.github.io/metrics/dashboard/>.

At the top you see which repositories are tracked (here `vitejs/vite` and `withastro/astro`) and,
on the right, **Data as of** with the time of the last collection in your time zone. Data is
collected twice a day, so it is at most about 12 hours old.

Below are two sections: **Delivery** (cycle time, DORA delivery performance and pull request
health, each under its own heading) and **CI pipelines**. The header says which period the tiles show
and what they are compared with, for example "Last 30 days, compared with the previous 30". Under
each section's title, a line says how many tiles got worse or better and how many are in the lowest
benchmark level.

## 2. Read one tile

Find the **Pickup time** tile. It answers "how long does a pull request wait for its first review?"
The numbers below are an example; yours will differ, since data refreshes twice a day.

![The Pickup time tile: a blue square before the name, 29 h with a red "↑ 72%" badge; a weekly trend line, grey for earlier weeks and blue for the last 30 days; a four-band tier track with the last band red and a marker near its end; "Needs improvement · LinearB · P75 7.6 d"; and at the bottom "Median · 236 PRs" and "History".](img/tile-pickup-time.png)

Read it from top to bottom:

1. **29 h** is the headline: the median pickup time of the last 30 days.
2. **↑ 72%** compares with the 30 days before. Red means worse, green better. Point at the badge for
   the full sentence.
3. The **trend line** shows the median per week. The blue part is the period you chose, the grey
   part the weeks before it. Point at a week to see its value and how many pull requests it has.
4. The **tier track** and **Needs improvement · LinearB · P75 7.6 d** rate the number. LinearB
   rates the 75th percentile of pickup time, here 7.6 days, against its benchmark scale. The
   coloured band is the level, best on the left, and the marker shows how deep into it the value
   is; see [Benchmark tiers](concepts/tiers.md).
5. **Median · 236 PRs** says how the number is computed and from how many pull requests.
6. The **blue square** before the name is pickup time's colour in the **Cycle time** headline tile,
   whose **Where the time goes** bar shows how much of a pull request's cycle time each phase takes.
7. The **ⓘ** button opens the exact definition, the whole tier scale and LinearB's own definition.

## 3. Change the period

Above the tiles, choose **90 d**. Every tile now covers the last 90 days and compares with the 90
days before. Then choose **Custom**: a calendar opens. Pick, for example, the first and the last day of last
month and choose **Apply**: the tiles follow the range. Choose **30 d** to go back.

## 4. Open a history chart

Select the **Cycle time / change lead time** tile, anywhere on it. A chart opens right below the
tile with one point per day. Switch to **Week** for a calmer line. **Table** under the chart shows the
same values as numbers. Select **Close** when you are done.

## 5. Filter by repository and PR label

The filters at the top, next to the period, apply to every section. Open **Repository: All** and
select one repository: every tile now counts only that repository. Filters for one section sit in its
header. In **Delivery**, open **PR label: All** and pick a label: the DORA deployment tiles say **Not
filtered by PR label**, because deployments have no pull request labels. **Clear** next to each row of
filters resets that row.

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
