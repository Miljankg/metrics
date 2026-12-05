import {
  dimensionIds,
  effectiveFilters,
  type Filters,
  filterFacts,
  ignoredFilters,
  localDate,
  type ManifestMetric,
  type Period,
} from '@metrics/core';
import { useEffect, useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button.tsx';
import { loadSiteData, type SiteData } from './data.ts';
import { type FilterMenu, filterOptions, type KnownValues } from './filter-options.ts';
import { defaultGrain } from './history.ts';
import { MetricHistory } from './MetricHistory.tsx';
import { MetricTile, tileId } from './MetricTile.tsx';
import { MultiSelect } from './MultiSelect.tsx';
import { PeriodSelect } from './PeriodSelect.tsx';
import {
  type Page,
  type PageSection,
  pageOf,
  sectionDefault,
  sectionFiltered,
  sectionFilters,
  withoutGlobal,
  withoutSection,
  withSectionFilter,
} from './page.ts';
import { type FilterSelection, resolvePeriod, useViewState, type ViewState } from './view-state.ts';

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

  if (state.status === 'ready') return <Dashboard data={state.data} />;
  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 py-7 sm:px-8">
      <h1 className="m-0 text-[22px] font-semibold tracking-tight">Engineering metrics</h1>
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
    </main>
  );
}

/** Lighter than the controls: says what a row of filters applies to. */
const SCOPE_LABEL = 'text-[12px] font-medium whitespace-nowrap text-muted-foreground';

/**
 * The page (018): a header with the filters for every section (period, repository) and links to the
 * sections, kept in view while scrolling; then the sections, each with its own filters next to its
 * title. A tile is filtered by the global filters and its section's.
 */
function Dashboard({ data }: { data: SiteData }) {
  const [view, setView] = useViewState();
  const { period, label: periodLabel } = useMemo(
    () => resolvePeriod({ period: view.period, range: view.range }, new Date()),
    [view.period, view.range],
  );
  const { manifest } = data;
  const page = useMemo(
    () => pageOf(manifest.metrics, manifest.layout, (manifest.teams?.length ?? 0) > 0),
    [manifest],
  );
  const repos = manifest.sources.flatMap((s) => s.repos);
  const known = { repo: repos, team: manifest.teams };
  const globalOptions = filterOptions(
    page.sections
      .flatMap((s) => s.metrics)
      .map((m) => ({
        dimensions: dimensionIds(m.dimensions),
        facts: data.facts.get(m.id) ?? [],
      })),
    known,
    sectionFilters(view.filters, page, { menus: [], keys: {} }),
    period,
    page.global,
  );
  const globalFiltered = page.global.some((m) => (view.filters[m.dimension]?.length ?? 0) > 0);
  const current = useCurrentSection(page.sections.map((s) => `section-${s.id}`));

  return (
    <>
      <header className="z-30 border-b border-border/70 bg-background/90 backdrop-blur-md sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 pt-5 pb-3 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <h1 className="m-0 text-[22px] font-semibold tracking-tight">Engineering metrics</h1>
              <p className="m-0 mt-0.5 text-[13.5px] text-ink-2">{repos.join(' · ')}</p>
            </div>
            <p className="m-0 text-[12.5px] text-muted-foreground">
              Data as of {localTime.format(new Date(manifest.dataAsOf))}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
              <legend className="sr-only">Filters for all sections</legend>
              <span aria-hidden="true" className={SCOPE_LABEL}>
                All sections
              </span>
              <PeriodSelect
                days={view.period}
                range={view.range}
                initialRange={{ from: localDate(period.start), to: localDate(period.end) }}
                min={
                  manifest.coverageStart ? localDate(new Date(manifest.coverageStart)) : undefined
                }
                max={localDate(new Date())}
                onPreset={(days) => setView({ period: days, range: null, grain: null })}
                onRange={(range) => setView({ range, grain: null })}
              />
              {page.global.map(({ dimension, label }) => (
                <MultiSelect
                  key={dimension}
                  label={label}
                  // Counts would add up pull requests, deployments and runs: leave them out here.
                  options={(globalOptions[dimension] ?? []).map(({ count: _c, ...o }) => o)}
                  selected={view.filters[dimension] ?? []}
                  onChange={(next) =>
                    setView({ filters: withFilter(view.filters, dimension, next) })
                  }
                />
              ))}
              {globalFiltered && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Clear filters for all sections"
                  onClick={() => setView({ filters: withoutGlobal(view.filters, page) })}
                  className="text-[12.5px] font-normal text-ink-2"
                >
                  Clear
                </Button>
              )}
            </fieldset>
            {page.sections.length > 1 && (
              <nav aria-label="Sections" className="flex items-center gap-1 text-[12.5px]">
                {page.sections.map((s) => {
                  const here = current === `section-${s.id}`;
                  return (
                    <a
                      key={s.id}
                      href={`#section-${s.id}`}
                      aria-current={here ? 'location' : undefined}
                      className={`rounded-md px-2 py-1 transition-colors duration-(--duration-fast) hover:bg-muted hover:text-foreground ${
                        here ? 'bg-muted font-medium text-foreground' : 'text-ink-2'
                      }`}
                    >
                      {s.name}
                    </a>
                  );
                })}
              </nav>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1360px] flex-col gap-10 px-4 pt-6 pb-12 sm:px-8">
        {page.sections.map((section) => (
          <Section
            key={section.id}
            section={section}
            page={page}
            data={data}
            view={view}
            setView={setView}
            period={period}
            periodLabel={periodLabel}
            known={known}
          />
        ))}
      </main>
    </>
  );
}

/**
 * The section being read: the last one whose top has passed below the header, or the last section
 * once the page is scrolled to the end (it may be too short to reach the header). Null above the
 * first section.
 */
function useCurrentSection(ids: readonly string[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const key = ids.join(' ');
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the ids
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      const atEnd =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let found: string | null = null;
      for (const id of ids) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= header + 24) found = id;
      }
      setCurrent(atEnd && window.scrollY > 0 ? (ids.at(-1) ?? found) : found);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [key]);
  return current;
}

/** A global filter's new selection; an empty one is dropped from the URL. */
function withFilter(selection: FilterSelection, key: string, values: string[]): FilterSelection {
  const { [key]: _old, ...rest } = selection;
  return values.length > 0 ? { ...rest, [key]: values } : rest;
}

interface SectionProps {
  section: PageSection;
  page: Page;
  data: SiteData;
  view: ViewState;
  setView: (patch: Partial<ViewState>) => void;
  period: Period;
  periodLabel: string;
  known: KnownValues;
}

/** One section: title, description and its own filters, then its tiles and an open history. */
function Section({ section, page, data, view, setView, period, periodLabel, known }: SectionProps) {
  const titleId = useId();
  const filters = sectionFilters(view.filters, page, section);
  const menus = [...page.global, ...section.menus];
  const options = filterOptions(
    section.metrics.map((m) => ({
      dimensions: dimensionIds(m.dimensions),
      facts: data.facts.get(m.id) ?? [],
    })),
    known,
    filters,
    period,
    section.menus,
  );
  const defaults = Object.fromEntries(
    section.menus.map((m) => [m.dimension, sectionDefault(section, m.dimension)]),
  );
  // A tile's default filters (e.g. a pipeline's trigger) hold until the viewer picks values.
  const factsOf = (metric: ManifestMetric) =>
    filterFacts(
      data.facts.get(metric.id) ?? [],
      effectiveFilters(filters, metric.defaultFilters),
      metric.dimensions,
    );
  const nounOf = (d: string) => menus.find((m) => m.dimension === d)?.noun ?? d;
  const selected = section.metrics.find((m) => m.id === view.metric);
  const selectedGrain = selected ? defaultGrain(selected, period.days) : null;
  const grain =
    selected && view.grain && selected.grains.includes(view.grain) ? view.grain : selectedGrain;

  const tile = (metric: ManifestMetric) => {
    const open = metric.id === selected?.id;
    const hasHistory = defaultGrain(metric, period.days) !== null;
    const ignored = ignoredFilters(filters, metric.dimensions);
    // Defaults the section menu already shows need no note on the tile.
    const ownDefaults = Object.fromEntries(
      Object.entries(metric.defaultFilters ?? {}).filter(([d]) => !defaults[d]),
    );
    const notes = defaultNotes({ defaultFilters: ownDefaults }, filters, menus);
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
            ...notes,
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
    <section
      id={`section-${section.id}`}
      aria-labelledby={titleId}
      className="flex scroll-mt-36 flex-col gap-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border/70 pb-3">
        <div className="max-w-[62ch]">
          <h2 id={titleId} className="m-0 text-[17px] font-semibold tracking-tight">
            {section.name}
          </h2>
          {section.description && (
            <p className="m-0 mt-0.5 text-[13px] text-ink-2">{section.description}</p>
          )}
        </div>
        {section.menus.length > 0 && (
          <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
            <legend className="sr-only">Filters for {section.name}</legend>
            <span aria-hidden="true" className={SCOPE_LABEL}>
              This section
            </span>
            {section.menus.map(({ dimension, label }) => {
              const fallback = defaults[dimension];
              return (
                <MultiSelect
                  key={dimension}
                  label={label}
                  options={options[dimension] ?? []}
                  selected={filters[dimension] ? [...(filters[dimension] ?? [])] : []}
                  allLabel={fallback ? `${fallback.join(', ')} (default)` : undefined}
                  hint={
                    fallback
                      ? `Showing ${fallback.join(', ')} until you pick ${label.toLowerCase()}s.`
                      : undefined
                  }
                  onChange={(next) =>
                    setView({
                      filters: withSectionFilter(view.filters, section, dimension, next),
                    })
                  }
                />
              );
            })}
            {sectionFiltered(view.filters, section) && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Clear ${section.name} filters`}
                onClick={() => setView({ filters: withoutSection(view.filters, section) })}
                className="text-[12.5px] font-normal text-ink-2"
              >
                Clear
              </Button>
            )}
          </fieldset>
        )}
      </div>
      {/*
        The open history follows its tile as a full-width grid item. Dense packing lets the
        tiles after it fill the rest of the tile's row first, so the panel opens right below
        that row, while the DOM (and keyboard) order stays tile → panel → next tile.
      */}
      <div className="isolate grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
        {section.metrics.map((metric) => [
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
