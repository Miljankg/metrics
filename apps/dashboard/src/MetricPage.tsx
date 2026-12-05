import {
  aggregate,
  effectiveFilters,
  type Fact,
  filterFacts,
  type ManifestMetric,
  type Period,
  periodDays,
  previousPeriod,
  type TimeGrain,
} from '@metrics/core';
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, ExternalLinkIcon } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { StageBar } from '@/components/StageBar.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.tsx';
import { Breakdown } from './Breakdown.tsx';
import { describeComparison, partialNote, valuesIn } from './comparison.ts';
import type { SiteData } from './data.ts';
import type { KnownValues } from './filter-options.ts';
import { AGGREGATE_LABEL, aggregateLabel, bucketLabel, filledDayShare } from './history.ts';
import {
  itemLink,
  longestStage,
  singular,
  trendBuckets,
  trendWindow,
  worstFirst,
} from './metric-page.ts';
import type { Page, PageSection } from './page.ts';
import { sectionFilters } from './page.ts';
import { formatAmount, itemsOption, type PageColors, trendOption } from './page-charts.ts';
import { SectionFilters } from './SectionFilters.tsx';
import { rampSteps, stageShares } from './stages.ts';
import { describeScale, describeTier, scaleSource, type TierTone } from './tier.ts';
import { type ViewState, viewHref } from './view-state.ts';

const EChart = lazy(() => import('./EChart.tsx'));

const TONE_DOT: Record<TierTone, string> = {
  good: 'bg-status-good',
  warn: 'bg-status-warn',
  critical: 'bg-status-critical',
};

const VERDICT_TEXT = {
  better: 'bg-good/10 text-good',
  worse: 'bg-bad/10 text-bad',
  unchanged: 'bg-muted text-ink-2',
  neutral: 'bg-muted text-ink-2',
} as const;

const shortDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

interface MetricPageProps {
  metric: ManifestMetric;
  section: PageSection;
  page: Page;
  data: SiteData;
  view: ViewState;
  setView: (patch: Partial<ViewState>, update?: { push?: boolean }) => void;
  period: Period;
  periodLabel: string;
  known: KnownValues;
}

/**
 * One metric on its own page (020): where the dashboard tile and its history panel answer "how
 * are we doing?", the page answers "why?". What it shows follows from the definition: the trend
 * over the benchmark bands for every metric, where the time goes for a metric with stages, every
 * item for a metric with an item grain, and the timed parts for a metric with a breakdown.
 */
export function MetricPage({
  metric,
  section,
  page,
  data,
  view,
  setView,
  period,
  periodLabel,
  known,
}: MetricPageProps) {
  const filters = sectionFilters(view.filters, page, section);
  const factsOf = useCallback(
    (m: ManifestMetric) =>
      filterFacts(
        data.facts.get(m.id) ?? [],
        effectiveFilters(filters, m.defaultFilters),
        m.dimensions,
      ),
    [data, filters],
  );
  const facts = factsOf(metric);
  const coverageStart = metric.coverageStart ?? data.manifest.coverageStart;
  const leave = (patch: Partial<ViewState>) => setView({ page: null, ...patch }, { push: true });
  const home = viewHref({ ...view, page: null });

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    const before = document.title;
    document.title = `${metric.name} · Engineering metrics`;
    return () => {
      document.title = before;
    };
  }, [metric.name]);

  const stages = useMemo(() => {
    const ids = metric.stages ?? [];
    const list = ids.flatMap((id) => data.manifest.metrics.find((m) => m.id === id) ?? []);
    if (list.length === 0 || list.length !== ids.length) return null;
    const colors = rampSteps(list.length).map((step) => `var(--ramp-${step})`);
    return list.map((m, i) => ({ metric: m, color: colors[i] ?? '', facts: factsOf(m) }));
  }, [metric.stages, data, factsOf]);

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-4 px-4 pt-5 pb-12 sm:px-8">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <ol className="m-0 flex list-none flex-wrap items-center gap-1 p-0">
          <li>
            <a
              href={home}
              onClick={(event) => {
                event.preventDefault();
                leave({});
              }}
              className="text-ink-2 hover:text-foreground"
            >
              Dashboard
            </a>
          </li>
          <ChevronRightIcon aria-hidden="true" className="size-3" />
          <li>
            <a
              href={`${home}#section-${section.id}`}
              onClick={(event) => {
                event.preventDefault();
                leave({});
                requestAnimationFrame(() =>
                  document.getElementById(`section-${section.id}`)?.scrollIntoView?.(),
                );
              }}
              className="text-ink-2 hover:text-foreground"
            >
              {section.name}
            </a>
          </li>
          <ChevronRightIcon aria-hidden="true" className="size-3" />
          <li aria-current="page" className="font-medium text-foreground">
            {metric.name}
          </li>
        </ol>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border/70 pb-3">
        <div className="max-w-[72ch]">
          <h2 className="m-0 text-2xl font-semibold tracking-tight">
            {metric.name}
            {metric.split && (
              <span className="font-normal text-muted-foreground"> · {metric.split.metric}</span>
            )}
          </h2>
          <p className="m-0 mt-1 text-sm text-ink-2">{metric.description}</p>
        </div>
        <SectionFilters
          section={section}
          page={page}
          data={data}
          view={view}
          setView={setView}
          period={period}
          known={known}
        />
      </div>

      <Summary metric={metric} facts={facts} period={period} coverageStart={coverageStart} />

      <Trend metric={metric} facts={facts} period={period} coverageStart={coverageStart} />

      {stages && (
        <Card
          title="Stages"
          caption={`Each stage's share of a ${singular(metric.itemNoun)}'s ${metric.name.toLowerCase()}, averaged over the period's ${metric.itemNoun} that have every stage`}
        >
          <StageSection
            metric={metric}
            facts={facts}
            period={period}
            stages={stages}
            setView={setView}
            view={view}
          />
        </Card>
      )}

      {metric.grains.includes('item') && (
        <Items
          metric={metric}
          facts={facts}
          period={period}
          periodLabel={periodLabel}
          sources={data.manifest.sources}
          stages={stages}
        />
      )}

      {metric.breakdown && (
        <Card
          title={`The ${metric.breakdown.noun}`}
          caption={`What the ${metric.itemNoun} of the period spent their time on`}
        >
          <Breakdown
            metric={{ ...metric, breakdown: metric.breakdown }}
            facts={facts}
            period={period}
          />
        </Card>
      )}

      <About metric={metric} />
    </main>
  );
}

function Card({
  title,
  caption,
  actions,
  children,
}: {
  title: string;
  caption?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-xl border bg-card px-4 pt-3.5 pb-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="m-0 text-base font-semibold">{title}</h3>
          {caption && <p className="m-0 text-xs text-muted-foreground">{caption}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border bg-card px-4 py-3.5">
      <p className="m-0 text-xs text-ink-2">{label}</p>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">{value}</div>
      {children && <div className="text-xs text-muted-foreground">{children}</div>}
    </div>
  );
}

function Big({ value, unit }: { value: string; unit?: string }) {
  return (
    <p className="m-0 flex items-baseline gap-1">
      <span className="text-3xl leading-none font-semibold tracking-tight">{value}</span>
      {unit && <span className="text-base font-medium text-ink-2">{unit}</span>}
    </p>
  );
}

/** The period's numbers: the aggregate and its change, the rated statistic, items, days with items. */
function Summary({
  metric,
  facts,
  period,
  coverageStart,
}: {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  coverageStart?: string;
}) {
  const values = valuesIn(facts, period);
  const previous = previousPeriod(period);
  const before = valuesIn(facts, previous);
  const result = aggregate(metric.aggregate, values, periodDays(period));
  const earlier = aggregate(metric.aggregate, before, periodDays(previous));
  const partial = partialNote(period, coverageStart);
  const comparison = partial ? null : describeComparison(metric, facts, period, coverageStart);
  const tier = describeTier(metric, values, periodDays(period));
  const ratedKind = metric.tiers?.aggregate;
  const split = (v: number | null) => {
    if (v === null) return { value: '—' };
    const [value, ...unit] = formatAmount(v, metric).split(' ');
    return { value: value ?? '—', unit: unit.join(' ') };
  };
  const days = metric.grains.includes('day') ? filledDayShare(facts, period) : null;
  const dayCount = Math.ceil(period.days);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label={aggregateLabel(metric)}
        value={
          <>
            <Big {...split(result)} />
            {comparison?.kind === 'change' && (
              <span
                title={comparison.label}
                className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${VERDICT_TEXT[comparison.verdict]}`}
              >
                <span className="sr-only">{comparison.label}</span>
                <span aria-hidden="true">
                  {comparison.arrow} {comparison.amount}
                </span>
              </span>
            )}
          </>
        }
      >
        {partial ??
          (comparison?.kind === 'note'
            ? comparison.text
            : earlier !== null &&
              `${formatAmount(earlier, metric)} in the previous ${period.days} days`)}
      </Stat>
      {tier && (
        <Stat
          label={`${ratedKind && ratedKind !== metric.aggregate ? AGGREGATE_LABEL[ratedKind] : aggregateLabel(metric)}, rated by ${tier.framework}`}
          value={<Big {...split(tier.rated)} />}
        >
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-1.5 rounded-full ${TONE_DOT[tier.tone]}`} />
            <span className="font-medium text-foreground">{tier.label}</span>
            <span>
              level {tier.index + 1} of {tier.count}
            </span>
          </span>
        </Stat>
      )}
      <Stat
        label={metric.itemNoun.replace(/^./, (c) => c.toUpperCase())}
        value={<Big value={values.length.toLocaleString()} />}
      >
        {before.length.toLocaleString()} in the previous {period.days} days
      </Stat>
      {days !== null && (
        <Stat
          label={`Days with ${metric.itemNoun}`}
          value={
            <Big value={Math.round(days * dayCount).toLocaleString()} unit={`of ${dayCount}`} />
          }
        >
          {days < 0.5
            ? `Most days have none: ${metric.itemNoun} arrive in batches`
            : `${metric.itemNoun} arrive on most days`}
        </Stat>
      )}
    </div>
  );
}

/** The aggregate per week (or day) over the benchmark bands, with the rated statistic. */
function Trend({
  metric,
  facts,
  period,
  coverageStart,
}: {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  coverageStart?: string;
}) {
  const grain: TimeGrain = metric.grains.includes('week') ? 'week' : 'day';
  const buckets = useMemo(
    () => trendBuckets(facts, metric, trendWindow(period, coverageStart), period, grain),
    [facts, metric, period, coverageStart, grain],
  );
  const option = useCallback(
    (colors: PageColors) => trendOption(buckets, metric, grain, colors),
    [buckets, metric, grain],
  );
  const ratedKind = metric.tiers?.aggregate;
  const hasRated = buckets.some((b) => b.rated !== null);
  const scale = metric.tiers ? describeScale(metric) : null;
  const summary = `${aggregateLabel(metric)}${hasRated && ratedKind ? ` and ${AGGREGATE_LABEL[ratedKind]}` : ''} per ${grain}, last ${buckets.length} ${grain}s`;

  return (
    <Card title={`${metric.name} by ${grain}`} caption={summary}>
      <Tabs defaultValue="chart" className="gap-3">
        <TabsList aria-label="View" className="h-7">
          <TabsTrigger value="chart" className="px-2.5 text-xs">
            Chart
          </TabsTrigger>
          <TabsTrigger value="table" className="px-2.5 text-xs">
            Table
          </TabsTrigger>
        </TabsList>
        <TabsContent value="chart" className="flex flex-col gap-2">
          <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-ink-2">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-primary" />
              {aggregateLabel(metric)}
            </li>
            {hasRated && ratedKind && (
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-muted-foreground" />
                {AGGREGATE_LABEL[ratedKind]}
              </li>
            )}
            {metric.tiers && (
              <li className="flex items-center gap-1.5" title={scale ?? undefined}>
                <span aria-hidden="true" className="flex h-3 w-4 overflow-hidden rounded-[3px]">
                  <span className="flex-1 bg-status-good/25" />
                  <span className="flex-1 bg-status-warn/25" />
                  <span className="flex-1 bg-status-critical/25" />
                </span>
                {metric.tiers.reference.framework} levels{scale ? `: ${scale}` : ''}
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 rounded-[3px] bg-primary/15" />
              The selected period
            </li>
          </ul>
          <Suspense
            fallback={<div className="h-72 text-xs text-muted-foreground">Loading chart…</div>}
          >
            <EChart option={option} label={`${metric.name}: ${summary}`} />
          </Suspense>
        </TabsContent>
        <TabsContent value="table">
          <Table className="text-xs tabular-nums">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{grain === 'week' ? 'Week of' : 'Day'}</TableHead>
                <TableHead scope="col" className="text-right">
                  {aggregateLabel(metric)}
                </TableHead>
                {hasRated && ratedKind && (
                  <TableHead scope="col" className="text-right">
                    {AGGREGATE_LABEL[ratedKind]}
                  </TableHead>
                )}
                <TableHead scope="col" className="text-right">
                  {metric.itemNoun}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {buckets.map((b) => (
                <TableRow key={b.start.getTime()}>
                  <TableHead scope="row" className="font-normal text-foreground">
                    {bucketLabel(b.start, grain).replace('Week of ', '')}
                    {b.current ? '' : ' (before the period)'}
                  </TableHead>
                  <TableCell className="text-right">
                    {b.value === null ? '—' : formatAmount(b.value, metric)}
                  </TableCell>
                  {hasRated && (
                    <TableCell className="text-right">
                      {b.rated === null ? '—' : formatAmount(b.rated, metric)}
                    </TableCell>
                  )}
                  <TableCell className="text-right">{b.count.toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </Card>
  );
}

interface Stage {
  metric: ManifestMetric;
  color: string;
  facts: readonly Fact[];
}

/** The stage bar, and each stage with its median and a link to its own page. */
function StageSection({
  metric,
  facts,
  period,
  stages,
  view,
  setView,
}: {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  stages: readonly Stage[];
  view: ViewState;
  setView: MetricPageProps['setView'];
}) {
  const shares = stageShares(
    facts,
    stages.map((s) => s.facts),
    period,
  );
  if (!shares) {
    return (
      <p className="m-0 text-sm text-muted-foreground">
        No {metric.itemNoun} with every stage in this period.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <StageBar
        names={stages.map((s) => s.metric.name)}
        colors={stages.map((s) => s.color)}
        shares={shares}
        itemNoun={metric.itemNoun}
      />
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map((stage, i) => {
          const median = aggregate(
            stage.metric.aggregate,
            valuesIn(stage.facts, period),
            periodDays(period),
          );
          return (
            <li key={stage.metric.id} className="rounded-lg border px-3 py-2">
              <a
                href={viewHref({ ...view, page: stage.metric.id })}
                onClick={(event) => {
                  event.preventDefault();
                  setView({ page: stage.metric.id, metric: null, grain: null }, { push: true });
                }}
                className="flex items-center justify-between gap-2 text-sm text-foreground hover:text-primary"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-[2px]"
                    style={{ background: stage.color }}
                  />
                  {stage.metric.name}
                </span>
                <ChevronRightIcon aria-hidden="true" className="size-3.5" />
              </a>
              <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                {Math.round((shares.shares[i] ?? 0) * 100)}% of the time ·{' '}
                {aggregateLabel(stage.metric).toLowerCase()}{' '}
                {median === null ? '—' : formatAmount(median, stage.metric)}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type SortKey = 'value' | 'date';

/** Every item of the period: a dot per item, and a table, worst first, sortable. */
function Items({
  metric,
  facts,
  period,
  periodLabel,
  sources,
  stages,
}: {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  periodLabel: string;
  sources: SiteData['manifest']['sources'];
  stages: readonly Stage[] | null;
}) {
  const [sort, setSort] = useState<Sort>({
    key: 'value',
    worstFirst: true,
  });
  const items = useMemo(
    () => worstFirst(facts, period, metric.direction),
    [facts, period, metric.direction],
  );
  const links = useMemo(() => items.map((f) => itemLink(f, sources)), [items, sources]);
  const values = items.map((f) => f.value);
  const center = aggregate(metric.aggregate, values, periodDays(period));
  const ratedKind = metric.tiers?.aggregate;
  const rated =
    ratedKind && ratedKind !== metric.aggregate
      ? aggregate(ratedKind, values, periodDays(period))
      : null;
  const option = useCallback(
    (colors: PageColors) =>
      itemsOption(
        items,
        links,
        metric,
        [
          { label: aggregateLabel(metric), value: center, color: 'accent' },
          ...(ratedKind && rated !== null
            ? [{ label: AGGREGATE_LABEL[ratedKind], value: rated, color: 'muted' as const }]
            : []),
        ],
        colors,
      ),
    [items, links, metric, center, rated, ratedKind],
  );
  const open = useCallback(
    (index: number) => {
      const url = links[index]?.url;
      if (url) window.open(url, '_blank', 'noopener');
    },
    [links],
  );
  const stageFacts = useMemo(
    () =>
      stages?.map((s) => ({
        name: s.metric.name,
        facts: new Map(s.facts.map((f) => [f.item_key, f.value])),
      })) ?? null,
    [stages],
  );
  const rows = useMemo(() => {
    const indexed = items.map((fact, i) => ({ fact, link: links[i] ?? { label: fact.item_key } }));
    if (sort.key === 'date') {
      indexed.sort((a, b) => (sort.worstFirst ? -1 : 1) * a.fact.ts.localeCompare(b.fact.ts));
    } else if (!sort.worstFirst) indexed.reverse();
    return indexed;
  }, [items, links, sort]);
  const one = singular(metric.itemNoun);

  if (items.length === 0) {
    return (
      <Card title={`Every ${one} in the period`}>
        <p className="m-0 text-sm text-muted-foreground">No {metric.itemNoun} in this period.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Every ${one} in the period`}
      caption={`${items.length.toLocaleString()} ${metric.itemNoun}, ${periodLabel}. One dot per ${one} at its time${values.some((v) => v > 0) ? '; click one to open it' : ''}.`}
    >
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
            fallback={<div className="h-72 text-xs text-muted-foreground">Loading chart…</div>}
          >
            <EChart
              option={option}
              onClick={open}
              label={`${items.length} ${metric.itemNoun} in the period by their value; ${aggregateLabel(metric).toLowerCase()} ${center === null ? '—' : formatAmount(center, metric)}`}
            />
          </Suspense>
        </TabsContent>
        <TabsContent value="table">
          <div className="max-h-[420px] overflow-auto">
            <Table className="text-xs tabular-nums">
              <TableHeader className="sticky top-0 bg-card">
                <TableRow>
                  <TableHead scope="col">{one.replace(/^./, (c) => c.toUpperCase())}</TableHead>
                  <SortHeader
                    by="value"
                    align="right"
                    sort={sort}
                    setSort={setSort}
                    direction={metric.direction}
                  >
                    {metric.name}
                  </SortHeader>
                  <SortHeader by="date" sort={sort} setSort={setSort} direction={metric.direction}>
                    Date
                  </SortHeader>
                  {stageFacts && <TableHead scope="col">Longest stage</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ fact, link }) => {
                  const longest = stageFacts ? longestStage(fact.item_key, stageFacts) : null;
                  return (
                    <TableRow key={fact.item_key}>
                      <TableHead scope="row" className="font-normal">
                        {link.url ? (
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            {link.label}
                            <ExternalLinkIcon aria-hidden="true" className="size-3" />
                          </a>
                        ) : (
                          link.label
                        )}
                      </TableHead>
                      <TableCell className="text-right font-medium">
                        {formatAmount(fact.value, metric)}
                      </TableCell>
                      <TableCell className="text-ink-2">
                        {shortDay.format(new Date(fact.ts))}
                      </TableCell>
                      {stageFacts && (
                        <TableCell>
                          {longest ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className="size-2 rounded-[2px]"
                                style={{ background: stages?.[longest.index]?.color }}
                              />
                              {longest.name}
                              <span className="text-muted-foreground">
                                {formatAmount(
                                  longest.value,
                                  stages?.[longest.index]?.metric ?? metric,
                                )}
                              </span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
}

interface Sort {
  key: SortKey;
  /** Worst first for the value, newest first for the date. */
  worstFirst: boolean;
}

/** A column header that sorts the items table; a second click turns the order around. */
function SortHeader({
  by,
  children,
  align,
  sort,
  setSort,
  direction,
}: {
  by: SortKey;
  children: ReactNode;
  align?: 'right';
  sort: Sort;
  setSort: (sort: Sort) => void;
  direction: ManifestMetric['direction'];
}) {
  const active = sort.key === by;
  // Worst first is largest first, unless higher is better; newest first is descending.
  const descending =
    by === 'date' ? sort.worstFirst : sort.worstFirst !== (direction === 'higher_is_better');
  const Icon = descending ? ArrowDownIcon : ArrowUpIcon;
  return (
    <TableHead
      scope="col"
      aria-sort={active ? (descending ? 'descending' : 'ascending') : undefined}
      className={align === 'right' ? 'text-right' : undefined}
    >
      <button
        type="button"
        onClick={() => setSort({ key: by, worstFirst: active ? !sort.worstFirst : true })}
        className={`inline-flex items-center gap-1 font-medium ${active ? 'text-foreground' : ''}`}
      >
        {children}
        <Icon aria-hidden="true" className={`size-3 ${active ? '' : 'opacity-0'}`} />
      </button>
    </TableHead>
  );
}

/** What the metric means, its benchmark scale and its sources (the tile's info, written out). */
function About({ metric }: { metric: ManifestMetric }) {
  const scale = describeScale(metric);
  const LINK = 'text-primary hover:underline';
  return (
    <Card title="About this metric">
      <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
        <dt className="text-muted-foreground">Computed as</dt>
        <dd className="m-0">
          {aggregateLabel(metric)} over the {metric.itemNoun} in the period;{' '}
          {metric.direction === 'lower_is_better'
            ? 'lower is better'
            : metric.direction === 'higher_is_better'
              ? 'higher is better'
              : 'neither direction is better'}
        </dd>
        {scale && metric.tiers && (
          <>
            <dt className="text-muted-foreground">Benchmark</dt>
            <dd className="m-0">
              {scale} ({scaleSource(metric)}).{' '}
              <a
                href={metric.tiers.reference.url}
                target="_blank"
                rel="noreferrer"
                className={LINK}
              >
                Source
              </a>
            </dd>
          </>
        )}
        {metric.references && (
          <>
            <dt className="text-muted-foreground">Defined by</dt>
            <dd className="m-0 flex flex-wrap gap-x-3">
              {metric.references.map((ref) => (
                <a
                  key={ref.url + ref.name}
                  href={ref.url}
                  target="_blank"
                  rel="noreferrer"
                  className={LINK}
                >
                  {ref.framework}: {ref.name}
                </a>
              ))}
            </dd>
          </>
        )}
      </dl>
    </Card>
  );
}
