# Dashboard reference

Every control, element and message of the dashboard, and the URL parameters that store a view. For a
guided first look, see [Get started](../get-started.md).

## Page layout

The page has a header with the filters for every section, then one section per group of metrics,
each with its own filters. Inside a section, tiles can sit in headed groups, each starting with a
large headline tile. Sections, groups and their metrics come from `dashboard.sections` in the
installation config ([Choose metrics](../how-to/choose-metrics.md)).

| Part             | What it holds                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header           | Title, tracked repositories, **Data as of**, the colour scheme, the filters for **All sections**, the period in words, links to the sections. Stays in view while you scroll (wider screens) |
| Section title    | Name, a line about the section, and what needs attention                                                                                                                                     |
| **This section** | The section's own filters, for what its metrics can be split by beyond the header's                                                                                                          |
| Group heading    | Name and a line about a group of tiles, e.g. **Cycle time**                                                                                                                                  |
| Headline tile    | A group's main metric: two columns wide, with a larger trend and **Where the time goes**                                                                                                     |
| Tiles            | The section's metrics; a tile opens its history below its row                                                                                                                                |

| Element               | Meaning                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository list       | The repositories this installation tracks (`config/installation.yaml`)                                                                       |
| **Data as of** _time_ | The oldest last completed collection among the tracked repositories, in your time zone, and how long ago that was                            |
| ⚠ in red before it    | The data is more than 36 hours old: scheduled collection (twice a day) has missed runs                                                       |
| Period in words       | e.g. "Last 30 days, compared with the previous 30": the period every tile shows and what its change badge compares with                      |
| Section links         | Jump to a section; the section you are reading is highlighted                                                                                |
| Attention line        | Under a section's title: how many tiles got **worse** or **better** than the previous period, and how many are in the lowest benchmark level |
| Colour scheme         | ☀ **Light**, ☾ **Dark** or 🖥 **System** (follows your operating system, the default). Kept in this browser                                   |

## Controls

Header (**All sections**):

| Control             | Options                                                     | Effect                                                                                               |
| ------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Period              | **7 d**, **30 d** (default), **90 d**, **180 d**            | The last N days up to now, starting at local midnight N days ago                                     |
| **Custom**          | A calendar: pick the first and the last day, then **Apply** | Whole local days, both included; replaces the preset. The button with the dates reopens the calendar |
| **Repository: All** | Any tracked repositories; search; **Select all**; **Clear** | Only items from the selected repositories, in every section                                          |
| **Clear**           | —                                                           | Resets the repository filter                                                                         |

Section headers (**This section**), in this installation:

| Control           | Section      | Options                                                                  | Effect                                                                                                                      |
| ----------------- | ------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **PR label: All** | Delivery     | Any PR label, or **No label**; search; **Clear**                         | Only pull requests with any of the selected labels                                                                          |
| **Team: All**     | Delivery     | Any team, or **No team**; search; **Clear**                              | Only pull requests whose author was in a selected team when they count; with teams only                                     |
| **Trigger**       | CI pipelines | What started a run; search; **Clear**                                    | Only runs with a selected trigger. Shows the pipelines' default, e.g. **Merge to default branch (default)**, until you pick |
| **Branch: All**   | CI pipelines | The branches of the runs left after the other filters; search; **Clear** | Only runs about a selected branch: a pull request's target, the pushed branch, or the tag                                   |
| **Clear**         | each         | —                                                                        | Resets that section's filters                                                                                               |

A section's menus are the dimensions its metrics have beyond the header's. Each menu's options and
counts respect the other menus' selections; "No _label_" appears only when some items have none.

### Motion

The period selection slides to your choice, changed digits on a tile rise or fall with the number,
and the history panel and filter menus ease in. With **reduce motion** set in your operating system,
nothing moves: values change at once.

### Keyboard

| Control                                   | Keys                                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Period, and **Day** / **Week**            | **Tab** to the group, arrow keys to move, **Space** or **Enter** to choose                                                      |
| **Repository**, **PR label**, **Team**, … | **Enter** opens the menu; type to search; **↑** / **↓** to move, **Enter** to tick or untick; **Escape** closes it              |
| Calendar                                  | Arrow keys move by day and week, **Page Up** / **Page Down** by month, **Enter** picks a day; **Escape** closes without changes |
| Colour scheme                             | **Tab** to the group, arrow keys to move, **Space** or **Enter** to choose                                                      |

## Tile

Click anywhere on a tile to open or close its history chart.

| Element                        | Example                                  | Meaning                                                                                                                                                                                            |
| ------------------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name                           | Pickup time                              | The metric. A tile per pipeline shows the pipeline and the metric: "Vite CI · Pipeline duration". A square before the name is the metric's colour in its group's **Where the time goes** bar       |
| Info button (ⓘ)                | —                                        | Opens the definition, the full tier scale with a **Source** link, and the framework's own definition of the metric                                                                                 |
| Headline                       | 38 h                                     | The metric's aggregate over the period. Durations show as s, min, h or d (one decimal under 10 min); shares as %                                                                                   |
| Change badge                   | ↑ 87%                                    | Change against the same number of days right before (see the period in words in the header); green better, red worse. From 1000% up, the absolute change (e.g. +16 h). Hover for the full sentence |
| Trend line                     | —                                        | The aggregate per week: at least the last 12 weeks, the weeks of the period in blue. Hover a week for its value and items                                                                          |
| Tier track                     | ▬▬▬▮▬                                    | One band per benchmark level, best on the left; the coloured band is the level, the marker where the value sits inside it                                                                          |
| Tier                           | Needs improvement · LinearB · P75 10.7 d | Level on the benchmark scale, the scale's source and, if different from the headline, the rated statistic                                                                                          |
| Basis                          | Median · 238 PRs                         | Aggregate and number of items in the period                                                                                                                                                        |
| **History** / **Hide history** | —                                        | Opens or closes the history chart, like a click on the tile                                                                                                                                        |

The trend line starts at the first full week of collected data, so a partly collected week doesn't
look like a dip. Tiles in a row line up: values, trend lines and tier tracks sit at the same height.

### Headline tile

The first tile of a group can be its headline: the group's main metric, two columns wide, with the
elements of a tile plus **Where the time goes** when the metric splits into stages (cycle time:
coding, pickup, review, deploy).

| Element             | Example                            | Meaning                                                                                                    |
| ------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Bar                 | ▬▬▬▬▬▬▬▬                           | One segment per stage, in order, light to dark; its length is the stage's share                            |
| Legend              | Coding time 6% · Pickup time 31% … | Each stage's average share of an item's total: each PR's stages as shares of its cycle time, then averaged |
| Average share basis | Average share per item · 166 PRs   | The items of the period that have every stage                                                              |

Shares are averaged per item, not taken from the stage medians: medians don't add up.

### Tile messages

| Message                                      | Cause                                                                                           |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| No _items_ in this period                    | Nothing to show for the period (instead of a value)                                             |
| → No change                                  | The change is under 0.5%                                                                        |
| No comparison: data starts _date_            | The previous period starts before the collected history                                         |
| No _items_ in the previous _N_ days          | Nothing to compare with                                                                         |
| Partial: data starts _date_                  | The period starts before the collected history                                                  |
| Not filtered by PR label / team / repository | The metric has no such dimension; the filter is ignored for this tile                           |
| _Menu_: _value_ (default)                    | The tile filters by its default value (a pipeline's trigger) until you pick values in that menu |

## History chart

Opens right below its tile, joined to it by the outline.

| Element            | Meaning                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title and summary  | e.g. "Pickup time history · Median per day · last 30 days"                                                                                                                            |
| **Day** / **Week** | Bucket size. Default: daily up to 31 days, weekly beyond, and weekly when fewer than half the days have a value (PRs that ship in releases). Weeks start on Monday, in your time zone |
| **Chart**          | One point per bucket; hover a point for its value and item count. Rates are per day of the bucket that falls inside the period                                                        |
| **Table**          | The same values as a table                                                                                                                                                            |
| **Open page**      | Opens the metric's page, with the same period and filters                                                                                                                             |
| **Close**          | Closes the chart                                                                                                                                                                      |

## Metric page

A page per metric for the question "why?": what the metric's definition offers, for the period and
filters of the dashboard. Open it with **Open page** in a history chart; the address gets
`page=<metric ID>`, so **Back** returns to the dashboard as it was.

| Part                  | Shown for                        | What it holds                                                                                                                                                                                                                                                             |
| --------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Breadcrumb            | every metric                     | **Dashboard** › section › metric; the first two go back                                                                                                                                                                                                                   |
| Name and description  | every metric                     | The definition in words, and the section's own filters                                                                                                                                                                                                                    |
| Numbers               | every metric                     | The aggregate and its change with the previous period's value; the benchmark's rated statistic and level; items; days with items                                                                                                                                          |
| _Metric_ by week      | every metric                     | The aggregate per week, the rated statistic (e.g. P75) as a grey line, the benchmark levels as faint bands, the period shaded; **Table**                                                                                                                                  |
| **Stages**            | metrics with stages (cycle time) | **Where the time goes**, and each stage's share and median with a link to its own page                                                                                                                                                                                    |
| Every _item_          | metrics with a per-item grain    | One dot per item at its time, on a log axis when values span orders of magnitude, with the aggregate and rated lines; click a dot to open the item. **Table**: every item, worst first, with a link, its date and its longest stage; select **Date** or the value to sort |
| The _parts_           | metrics with a breakdown         | The typical item's timed parts and every part's statistics (see [Breakdown](#breakdown))                                                                                                                                                                                  |
| **About this metric** | every metric                     | How it is computed, which direction is better, the benchmark scale and the frameworks that define it                                                                                                                                                                      |

### Breakdown

Metrics whose items have timed parts (**Pipeline duration**: a run's jobs) show them below the
history chart and on the metric's page, for the period and filters you chose.

| Element        | Meaning                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Typical run    | The run with the median duration in the period (the lower middle one for an even count), with its duration and end time. **Open on GitHub** opens it                                                   |
| Waterfall      | One row per job, on the run's own timeline from 0. Hatched: waiting for a runner. Grey: running. Blue: the critical path. Hover a row's bar for its wait, running time and end                         |
| Critical path  | The jobs the run waited for: from the job that ended last, back through the job that ended as each one was queued. Inferred from times, because GitHub doesn't return job dependencies                 |
| Lanes          | For a pipeline of several workflows, the jobs are grouped under their workflow                                                                                                                         |
| All jobs table | Every job of the period's runs, slowest first: median and slowest-10% running time, median wait, how often it was on the critical path, the change of its median against the previous period, and runs |

## URL parameters

The view is kept in the address, so a link reproduces it.

| Parameter              | Value                                                        | Example                             | Default                      |
| ---------------------- | ------------------------------------------------------------ | ----------------------------------- | ---------------------------- |
| `period`               | `7`, `30`, `90` or `180`                                     | `period=90`                         | `30` (omitted)               |
| `from`                 | Local date `YYYY-MM-DD`, with `to`                           | `from=2026-10-01`                   | none                         |
| `to`                   | Local date `YYYY-MM-DD`, with `from`                         | `to=2026-10-31`                     | none                         |
| `repo`                 | `owner/name`; repeat for several                             | `repo=vitejs%2Fvite`                | all repositories             |
| `pr_label`             | PR label name or `(no label)`; repeat                        | `pr_label=bug&pr_label=feat`        | all labels                   |
| `team`                 | Team name or `(no team)`; repeat                             | `team=Platform`                     | all teams                    |
| `trigger`, `branch`, … | A dimension a metric declares; `(none)` for no value; repeat | `trigger=Pull+request`              | the tile's default, else all |
| `page`                 | Metric ID whose page is shown                                | `page=cycle_time`                   | the dashboard                |
| `metric`               | Metric ID whose history is open                              | `metric=pickup_time`                | none                         |
|                        | A pipeline tile: `<id>__<pipeline>`                          | `metric=pipeline_duration__vite_ci` |                              |
| `grain`                | `day` or `week`                                              | `grain=week`                        | by period length and data    |

`from` and `to` replace `period` when both are valid dates. Invalid values are ignored.

## Related

- [Metrics reference](metrics.md)
- [Compare periods](../how-to/compare-periods.md)
