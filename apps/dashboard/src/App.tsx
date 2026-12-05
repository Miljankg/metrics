import {
  activeDimensions,
  dimensionIds,
  effectiveFilters,
  type Fact,
  type Filters,
  filterFacts,
  ignoredFilters,
  localDate,
  type ManifestMetric,
  type Period,
} from '@metrics/core';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button.tsx';
import { loadSiteData, type SiteData } from './data.ts';
import { type FilterMenu, filterMenus, filterOptions } from './filter-options.ts';
import { defaultGrain } from './history.ts';
import { MetricHistory } from './MetricHistory.tsx';
import { MetricTile, tileId } from './MetricTile.tsx';
import { MultiSelect } from './MultiSelect.tsx';
import { PeriodSelect } from './PeriodSelect.tsx';
import { NO_SELECTION, resolvePeriod, useViewState, type ViewState } from './view-state.ts';

const HISTORY_ID = 'metric-history';

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SiteData };

const localTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    loadSiteData()
      .then((data) => setState(data ? { status: 'ready', data } : { status: 'empty' }))
      .catch((error: unknown) =>
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        }),
      );
  }, []);

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 py-7 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-tight">Engineering metrics</h1>
          {state.status === 'ready' && (
            <p className="m-0 mt-0.5 text-[13.5px] text-ink-2">
              {state.data.manifest.sources.flatMap((s) => s.repos).join(' · ')}
            </p>
          )}
        </div>
        {state.status === 'ready' && (
          <p className="m-0 text-[12.5px] text-muted-foreground">
            Data as of {localTime.format(new Date(state.data.manifest.dataAsOf))}
          </p>
        )}
      </header>

      {state.status === 'loading' && <p className="text-sm text-muted-foreground">Loading…</p>}
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-bad">
          {state.message}
        </p>
      )}
      {state.status === 'empty' && (
        <p className="text-sm text-ink-2">
          No data yet. Run <code>pnpm metrics collect</code> and <code>pnpm metrics process</code>,
          then reload.
        </p>
      )}
      {state.status === 'ready' && <Dashboard data={state.data} />}
    </main>
  );
}

/** Filter row, tiles, and the history panel of the selected metric — all scoped by the same view. */
function Dashboard({ data }: { data: SiteData }) {
  const [view, setView] = useViewState();
  const { period, label: periodLabel } = useMemo(
    () => resolvePeriod({ period: view.period, range: view.range }, new Date()),
    [view.period, view.range],
  );
  const { coverageStart, teams } = data.manifest;
  const filters: Filters = view.filters;
  const filtered = activeDimensions(filters).length > 0;

  const repos = data.manifest.sources.flatMap((s) => s.repos);
  const menus = useMemo(
    () => filterMenus(data.manifest.metrics, (teams?.length ?? 0) > 0),
    [data, teams],
  );
  const metricFacts = useMemo(
    () =>
      data.manifest.metrics.map((m) => ({
        dimensions: dimensionIds(m.dimensions),
        facts: data.facts.get(m.id) ?? [],
      })),
    [data],
  );
  const options = filterOptions(metricFacts, { repo: repos, team: teams }, filters, period, menus);
  // A tile's default filters (e.g. a pipeline's trigger) hold until the viewer picks values.
  const factsOf = (metric: ManifestMetric) =>
    filterFacts(
      data.facts.get(metric.id) ?? [],
      effectiveFilters(filters, metric.defaultFilters),
      metric.dimensions,
    );

  return (
    <>
      <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
        <legend className="sr-only">Filters</legend>
        <PeriodSelect
          days={view.period}
          range={view.range}
          initialRange={{ from: localDate(period.start), to: localDate(period.end) }}
          min={coverageStart ? localDate(new Date(coverageStart)) : undefined}
          max={localDate(new Date())}
          onPreset={(days) => setView({ period: days, range: null, grain: null })}
          onRange={(range) => setView({ range, grain: null })}
        />
        {menus.map(({ dimension, label }) => (
          <MultiSelect
            key={dimension}
            label={label}
            options={options[dimension] ?? []}
            selected={view.filters[dimension] ?? []}
            onChange={(next) => setView({ filters: { ...view.filters, [dimension]: next } })}
          />
        ))}
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView({ filters: NO_SELECTION })}
            className="text-[12.5px] font-normal text-ink-2"
          >
            Clear filters
          </Button>
        )}
      </fieldset>
      <Metrics
        data={data}
        view={view}
        setView={setView}
        period={period}
        periodLabel={periodLabel}
        factsOf={factsOf}
        filters={filters}
        menus={menus}
      />
    </>
  );
}

interface MetricsProps {
  data: SiteData;
  view: ViewState;
  setView: (patch: Partial<ViewState>) => void;
  period: Period;
  periodLabel: string;
  factsOf: (metric: ManifestMetric) => Fact[];
  filters: Filters;
  menus: readonly FilterMenu[];
}

/** The tiles, and the history panel of the selected metric below them. */
function Metrics({
  data,
  view,
  setView,
  period,
  periodLabel,
  factsOf,
  filters,
  menus,
}: MetricsProps) {
  const nounOf = (d: string) => menus.find((m) => m.dimension === d)?.noun ?? d;
  const selected = data.manifest.metrics.find((m) => m.id === view.metric);
  const selectedGrain = selected ? defaultGrain(selected, period.days) : null;
  const grain =
    selected && view.grain && selected.grains.includes(view.grain) ? view.grain : selectedGrain;

  const tile = (metric: ManifestMetric) => {
    const open = metric.id === selected?.id;
    const hasHistory = defaultGrain(metric, period.days) !== null;
    const ignored = ignoredFilters(filters, metric.dimensions);
    return (
      <MetricTile
        key={metric.id}
        metric={metric}
        facts={factsOf(metric)}
        period={period}
        periodLabel={periodLabel}
        coverageStart={metric.coverageStart ?? data.manifest.coverageStart}
        note={
          [
            ...defaultNotes(metric, filters, menus),
            ...(ignored.length > 0 ? [`Not filtered by ${ignored.map(nounOf).join(' or ')}`] : []),
          ].join(' · ') || undefined
        }
        historyId={hasHistory ? HISTORY_ID : undefined}
        historyOpen={open}
        onToggleHistory={() => setView({ metric: open ? null : metric.id, grain: null })}
      />
    );
  };

  return (
    <>
      {groupByFramework(data.manifest.metrics).map((group) => (
        <section key={group.name} aria-label={group.name} className="flex flex-col gap-2">
          {group.name !== 'Metrics' && (
            <h2 className="m-0 text-[13px] font-semibold text-ink-2">{group.name}</h2>
          )}
          {/*
            The open history follows its tile as a full-width grid item. Dense packing lets the
            tiles after it fill the rest of the tile's row first, so the panel opens right below
            that row, while the DOM (and keyboard) order stays tile → panel → next tile.
          */}
          <div className="isolate grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
            {group.metrics.map((metric) => [
              tile(metric),
              metric === selected && grain && (
                <MetricHistory
                  key={HISTORY_ID}
                  id={HISTORY_ID}
                  anchorId={tileId(metric.id)}
                  metric={metric}
                  facts={factsOf(metric)}
                  period={period}
                  periodLabel={periodLabel}
                  grain={grain}
                  onGrainChange={(g) => setView({ grain: g })}
                  onClose={() => setView({ metric: null, grain: null })}
                />
              ),
            ])}
          </div>
        </section>
      ))}
    </>
  );
}

/**
 * What a tile shows by default where the viewer picked nothing (017), e.g. "Trigger: Merge to
 * default branch (default)".
 */
export function defaultNotes(
  metric: Pick<ManifestMetric, 'defaultFilters'>,
  filters: Filters,
  menus: readonly FilterMenu[],
): string[] {
  return Object.entries(metric.defaultFilters ?? {})
    .filter(([dimension]) => (filters[dimension]?.length ?? 0) === 0)
    .map(([dimension, values]) => {
      const label = menus.find((m) => m.dimension === dimension)?.label ?? dimension;
      return `${label}: ${values.join(', ')} (default)`;
    });
}

/**
 * Tiles grouped by their definition's `group`, else the framework of their first reference (LinearB,
 * DORA, …), in manifest order. Without any groups or references there is a single unnamed group.
 */
export function groupByFramework(
  metrics: readonly ManifestMetric[],
): { name: string; metrics: ManifestMetric[] }[] {
  if (!metrics.some((m) => m.references || m.group)) {
    return [{ name: 'Metrics', metrics: [...metrics] }];
  }
  const groups = new Map<string, ManifestMetric[]>();
  for (const metric of metrics) {
    const name = metric.group ?? metric.references?.[0]?.framework ?? 'Other';
    groups.set(name, [...(groups.get(name) ?? []), metric]);
  }
  return [...groups].map(([name, list]) => ({ name, metrics: list }));
}
