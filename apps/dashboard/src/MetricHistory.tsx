import { type Fact, type ManifestMetric, type Period, series, type TimeGrain } from '@metrics/core';
import { ArrowRightIcon } from 'lucide-react';
import {
  lazy,
  type RefObject,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PanelReveal } from '@/components/PanelReveal.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Button } from '@/components/ui/button.tsx';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.tsx';
import { Breakdown } from './Breakdown.tsx';
import { aggregateLabel, bucketLabel, formatPoint, timeGrains } from './history.ts';
import { type SnappedTab, snapTab, tabOutline } from './tab-outline.ts';

const HistoryChart = lazy(() => import('./HistoryChart.tsx'));

const GRAIN_LABEL: Record<TimeGrain, string> = { day: 'Day', week: 'Week' };

/** Most space between a tile and its panel for the two to be joined into one outline (px). */
const MAX_TAB_GAP = 24;

interface MetricHistoryProps {
  id: string;
  /** DOM id of the tile that opened the panel; the panel joins it like a folder tab. */
  anchorId?: string;
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  periodLabel: string;
  grain: TimeGrain;
  onGrainChange: (grain: TimeGrain) => void;
  onClose: () => void;
  /** The metric's page (020), where the breakdown, items and stages are. */
  pageHref?: string;
  onOpenPage?: () => void;
}

/** One metric over time: a line per day or week of the period, with a table view of the same data. */
export function MetricHistory({
  id,
  anchorId,
  metric,
  facts,
  period,
  periodLabel,
  grain,
  onGrainChange,
  onClose,
  pageHref,
  onOpenPage,
}: MetricHistoryProps) {
  const titleId = useId();
  const points = useMemo(
    () => series(facts, metric.aggregate, period, grain),
    [facts, metric.aggregate, period, grain],
  );
  // Bring the panel into view when it opens for a metric (tiles may be far above or below it).
  const panel = useRef<HTMLElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll again whenever another metric opens
  useEffect(() => {
    panel.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [metric.id]);
  const tab = useTabGeometry(panel, anchorId);
  // A rate is already "per day"/"per week"; say how it is bucketed instead of "per day per week".
  const isRate = metric.aggregate === 'per_day' || metric.aggregate === 'per_week';
  const summary = isRate
    ? `${aggregateLabel(metric)}, by ${grain} · ${periodLabel}`
    : `${aggregateLabel(metric)} per ${grain} · ${periodLabel}`;

  return (
    <section
      ref={panel}
      id={id}
      aria-labelledby={titleId}
      className={`relative col-span-full flex scroll-mt-40 flex-col gap-3 rounded-xl border bg-card px-4 pt-3.5 pb-3 ${
        tab ? 'border-transparent bg-clip-padding' : 'border-primary'
      }`}
    >
      {tab && (
        // The joined outline, in the grid's isolated stacking context: the fill sits behind the tile
        // and the panel (whose own borders are transparent) and closes the gap between them; the
        // stroke sits above them, so a card's background never covers part of it.
        <>
          <TabLayer tab={tab} className="-z-10 fill-card stroke-none" />
          <TabLayer tab={tab} className="z-10 fill-none stroke-primary" />
        </>
      )}
      <PanelReveal key={metric.id} className="flex flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id={titleId} className="m-0 text-lg font-semibold">
              {metric.name} history
            </h2>
            <p className="m-0 text-xs text-muted-foreground">{summary}</p>
          </div>
          <div className="flex items-center gap-2">
            <Segmented
              label="Grain"
              value={grain}
              options={timeGrains(metric).map((g) => ({ value: g, text: GRAIN_LABEL[g] }))}
              onChange={onGrainChange}
            />
            {pageHref && onOpenPage && (
              <Button variant="outline" size="sm" asChild className="text-xs font-normal">
                <a
                  href={pageHref}
                  onClick={(event) => {
                    event.preventDefault();
                    onOpenPage();
                  }}
                >
                  Open page
                  <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                </a>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-xs font-normal text-ink-2"
            >
              Close
            </Button>
          </div>
        </header>

        <Tabs defaultValue="chart" className="gap-3">
          <TabsList aria-label="View" className="h-7">
            <TabsTrigger value="chart" className="px-2.5 text-xs">
              Chart
            </TabsTrigger>
            <TabsTrigger value="table" className="px-2.5 text-xs">
              Table
            </TabsTrigger>
          </TabsList>
          <TabsContent value="chart">
            <Suspense
              fallback={<div className="h-64 text-xs text-muted-foreground">Loading chart…</div>}
            >
              <HistoryChart
                points={points}
                metric={metric}
                grain={grain}
                label={`${metric.name}: ${summary}`}
              />
            </Suspense>
          </TabsContent>
          <TabsContent value="table">
            <Table className="text-xs tabular-nums">
              <TableCaption className="sr-only">
                {metric.name}: {summary}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{GRAIN_LABEL[grain]}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {aggregateLabel(metric)}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {metric.itemNoun}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {points.map((p) => (
                  <TableRow key={p.start.getTime()}>
                    <TableHead scope="row" className="font-normal text-foreground">
                      {bucketLabel(p.start, grain)}
                    </TableHead>
                    <TableCell className="text-right">{formatPoint(p, metric)}</TableCell>
                    <TableCell className="text-right">{p.count.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>

        {/* A metric with timed parts (a pipeline's jobs) shows them right here too, as before 020. */}
        {metric.breakdown && (
          <section
            aria-label={`${metric.name}: ${metric.breakdown.noun}`}
            className="flex flex-col gap-3 border-t border-border/60 pt-3"
          >
            <Breakdown
              metric={{ ...metric, breakdown: metric.breakdown }}
              facts={facts}
              period={period}
            />
          </section>
        )}
      </PanelReveal>
    </section>
  );
}

/** The tile's and panel's places, in the panel's frame; re-measured when either changes size. */
/** One layer of the tab outline, placed on the device-pixel grid (see snapTab). */
function TabLayer({ tab, className }: { tab: SnappedTab; className: string }) {
  const { geometry: g, shiftX, shiftY, stroke } = tab;
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute overflow-visible ${className}`}
      style={{
        left: shiftX - 1,
        top: g.tileTop + shiftY - 1,
        width: g.width,
        height: g.height - g.tileTop,
      }}
      viewBox={`0 ${g.tileTop} ${g.width} ${g.height - g.tileTop}`}
    >
      <path d={tabOutline(g, stroke)} strokeWidth={stroke} />
    </svg>
  );
}

function useTabGeometry(
  panel: RefObject<HTMLElement | null>,
  anchorId?: string,
): SnappedTab | null {
  const [geometry, setGeometry] = useState<SnappedTab | null>(null);
  useLayoutEffect(() => {
    const element = panel.current;
    const anchor = anchorId ? document.getElementById(anchorId) : null;
    if (!element || !anchor) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      const tile = anchor.getBoundingClientRect();
      // Joined only when the panel opens right below its tile's row; below a headline tile that
      // spans two rows (019) it opens further down, with its own border.
      if (box.top - tile.bottom > MAX_TAB_GAP) {
        setGeometry(null);
        return;
      }
      const next = snapTab(box, tile, window.devicePixelRatio || 1);
      setGeometry((current) =>
        current && JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    measure();
    // Column count, tile height (an opened definition) and panel height all move the outline.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [panel, anchorId]);
  return geometry;
}
