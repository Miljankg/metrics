# Compare periods

Use this guide to look at a different stretch of time and read how it compares with the one before.

## Pick a preset period

1. Above the tiles, choose **7 d**, **30 d**, **90 d** or **180 d**.
2. Every tile and the open history chart now cover that many days up to now, starting at local
   midnight. The default is **30 d**.

## Pick a date range

1. Choose **Custom**. Two date fields, **From** and **To**, open on the period you were looking at.
2. Set both dates. Both days are included; a range that reaches today ends now.
3. To return to a preset, choose it again.

Dates after today count as today, and if **From** is after **To** the two are swapped. The fields offer
dates from the start of the collected history to today.

## Read the comparison

Each tile compares its period with the same number of days right before it, for example
"↑ 12% vs previous 30 days".

| You see                            | It means                                                         |
| ---------------------------------- | ---------------------------------------------------------------- |
| Green arrow                        | Better, given the metric's direction (lower or higher is better) |
| Red arrow                          | Worse                                                            |
| **→ No change**                    | Changed by less than 0.5%                                        |
| Arrow without color                | The metric has no better direction (review depth)                |
| **No comparison: data starts …**   | The previous period starts before the collected history          |
| **No PRs in the previous 30 days** | Nothing to compare with                                          |
| **Partial: data starts …**         | Your period itself starts before the collected history           |

The history goes back to when the repository was first collected (180 days for this installation).

## Related

- [Share a view](share-a-view.md): the period is part of the link.
- [Dashboard reference](../reference/dashboard.md)
