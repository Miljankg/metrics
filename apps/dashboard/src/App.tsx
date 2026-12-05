import {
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
import { DatabaseIcon, TriangleAlertIcon } from 'lucide-react';
import { type ReactNode, useEffect, useId, useMemo, useState } from 'react';
import type { StageBarProps } from '@/components/StageBar.tsx';
import { ThemeToggle } from '@/components/ThemeToggle.tsx';
import { Button } from '@/components/ui/button.tsx';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty.tsx';
import { Skeleton } from '@/components/ui/skeleton.tsx';
import { loadSiteData, type SiteData } from './data.ts';
import { type FilterMenu, filterOptions, type KnownValues } from './filter-options.ts';
import { isStale, periodStatement, timeAgo } from './header.ts';
import { defaultGrain, filledDayShare } from './history.ts';
import { MetricHistory } from './MetricHistory.tsx';
import { MetricTile, tileId } from './MetricTile.tsx';
import { MultiSelect } from './MultiSelect.tsx';
import { PeriodSelect } from './PeriodSelect.tsx';
import {
  type Page,
  type PageGroup,
  type PageSection,
  pageOf,
  sectionDefault,
  sectionFiltered,
  sectionFilters,
  withoutGlobal,
  withoutSection,
  withSectionFilter,
} from './page.ts';
import { rampSteps, stageShares } from './stages.ts';
import { sectionSummary, summaryPhrases } from './summary.ts';
import { useTheme } from './theme.ts';
import { type FilterSelection, resolvePeriod, useViewState, type ViewState } from './view-state.ts';

const HISTORY_ID = 'metric-history';

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SiteData };

const localTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const PAGE = 'mx-auto max-w-[1360px] px-4 sm:px-8';

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [theme, setTheme] = useTheme();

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

  const toggle = <ThemeToggle value={theme} onChange={setTheme} />;
  if (state.status === 'ready') return <Dashboard data={state.data} themeToggle={toggle} />;
  return (
    <>
      <header className="border-b border-border/70">
        <div className={`${PAGE} flex items-center justify-between gap-4 pt-5 pb-3`}>
          <h1 className="m-0 text-2xl font-semibold tracking-tight">Engineering metrics</h1>
          {toggle}
        </div>
      </header>
      <main className={`${PAGE} flex flex-col gap-5 pt-6 pb-12`}>
        {state.status === 'loading' && <LoadingTiles />}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-bad">
            {state.message}
          </p>
        )}
        {state.status === 'empty' && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <DatabaseIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No data yet</EmptyTitle>
              <EmptyDescription>
                Run <code>pnpm metrics collect</code> and <code>pnpm metrics process</code>, then
                reload.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </main>
    </>
  );
}

/** Placeholders in the shape of the tiles while the data loads (first load only). */
function LoadingTiles() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only">Loading…</p>
      <Skeleton className="h-6 w-40 motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((key) => (
          <Skeleton key={key} className="h-44 rounded-xl motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

/** Lighter than the controls: says what a row of filters applies to. */
const SCOPE_LABEL = 'text-xs font-medium whitespace-nowrap text-muted-foreground';

/**
 * The page (018): a header with the filters for every section (period, repository) and links to the
 * sections, kept in view while scrolling; then the sections, each with its own filters next to its
 * title. A tile is filtered by the global filters and its section's. The header says once which
 * period the tiles show and what they are compared with (019).
 */
function Dashboard({ data, themeToggle }: { data: SiteData; themeToggle: ReactNode }) {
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
  const asOf = new Date(manifest.dataAsOf);
  const now = new Date();
  const stale = isStale(asOf, now);

  return (
    <>
      <header className="z-30 border-b border-border/70 bg-background/90 backdrop-blur-md sm:sticky sm:top-0">
        <div className={`${PAGE} flex flex-col gap-3 pt-5 pb-3`}>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div>
              <h1 className="m-0 text-2xl font-semibold tracking-tight">Engineering metrics</h1>
              <p className="m-0 mt-0.5 text-sm text-ink-2">{repos.join(' · ')}</p>
            </div>
            <div className="flex items-center gap-3">
              <p
                className={`m-0 flex items-center gap-1.5 text-xs ${stale ? 'text-bad' : 'text-muted-foreground'}`}
              >
                {stale && <TriangleAlertIcon aria-hidden="true" className="size-3.5" />}
                <span>Data as of {localTime.format(asOf)}</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">{timeAgo(asOf, now)}</span>
              </p>
              {themeToggle}
            </div>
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
                  className="text-xs font-normal text-ink-2"
                >
                  Clear
                </Button>
              )}
              <p className="m-0 text-xs text-muted-foreground">
                {periodStatement(view, periodLabel, period.days)}
              </p>
            </fieldset>
            {page.sections.length > 1 && (
              <nav aria-label="Sections" className="flex items-center gap-1 text-xs">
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
      <main className={`${PAGE} flex flex-col gap-12 pt-6 pb-12`}>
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

const SUMMARY_DOT = { worse: 'bg-bad', better: 'bg-good', lowest: 'bg-status-critical' } as const;

/**
 * Headed groups (019) sit in a four-column grid, so a headline tile takes two columns and two rows
 * next to four tiles; a section without groups keeps as many columns as fit.
 */
const GROUP_GRID = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
const FLOW_GRID = 'grid-cols-[repeat(auto-fill,minmax(240px,1fr))]';

/**
 * One section: title, description, what needs attention and its own filters, then its groups of
 * tiles and an open history.
 */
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
  const coverageOf = (metric: ManifestMetric) =>
    metric.coverageStart ?? data.manifest.coverageStart;
  const nounOf = (d: string) => menus.find((m) => m.dimension === d)?.noun ?? d;
  const selected = section.metrics.find((m) => m.id === view.metric);
  const selectedGrain = selected
    ? defaultGrain(selected, period.days, filledDayShare(factsOf(selected), period))
    : null;
  const grain =
    selected && view.grain && selected.grains.includes(view.grain) ? view.grain : selectedGrain;
  const phrases = summaryPhrases(
    sectionSummary(
      section.metrics.map((metric) => ({
        metric,
        facts: factsOf(metric),
        coverageStart: coverageOf(metric),
      })),
      period,
    ),
  );
  const grouped = section.groups.some((g) => g.name);

  const tile = (metric: ManifestMetric, group: PageGroup, stages: StagesOf) => {
    const open = metric.id === selected?.id;
    const hasHistory = defaultGrain(metric, period.days) !== null;
    const ignored = ignoredFilters(filters, metric.dimensions);
    // Defaults the section menu already shows need no note on the tile.
    const ownDefaults = Object.fromEntries(
      Object.entries(metric.defaultFilters ?? {}).filter(([d]) => !defaults[d]),
    );
    const notes = defaultNotes({ defaultFilters: ownDefaults }, filters, menus);
    const headline = metric === group.headline;
    return (
      <MetricTile
        key={metric.id}
        metric={metric}
        facts={factsOf(metric)}
        period={period}
        periodLabel={periodLabel}
        coverageStart={coverageOf(metric)}
        note={
          [
            ...notes,
            ...(ignored.length > 0 ? [`Not filtered by ${ignored.map(nounOf).join(' or ')}`] : []),
          ].join(' · ') || undefined
        }
        historyId={hasHistory ? HISTORY_ID : undefined}
        historyOpen={open}
        onToggleHistory={() => setView({ metric: open ? null : metric.id, grain: null })}
        variant={headline ? 'headline' : 'tile'}
        swatch={stages.swatch(metric)}
        stages={headline ? stages.bar : undefined}
        headingLevel={group.name ? 4 : 3}
      />
    );
  };

  return (
    <section
      id={`section-${section.id}`}
      aria-labelledby={titleId}
      className="flex scroll-mt-36 flex-col gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border/70 pb-3">
        <div className="max-w-[64ch]">
          <h2 id={titleId} className="m-0 text-xl font-semibold tracking-tight">
            {section.name}
          </h2>
          {section.description && (
            <p className="m-0 mt-0.5 text-sm text-ink-2">{section.description}</p>
          )}
          {phrases.length > 0 && (
            <p className="m-0 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
              <span className="sr-only">Compared with the previous period:</span>
              {phrases.map(({ tone, text }) => (
                <span key={tone} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${SUMMARY_DOT[tone]}`}
                  />
                  <span className="font-medium text-foreground">{text}</span>
                </span>
              ))}
            </p>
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
                className="text-xs font-normal text-ink-2"
              >
                Clear
              </Button>
            )}
          </fieldset>
        )}
      </div>
      {section.groups.map((group, g) => {
        const stages = stagesOf(group, data, factsOf, period);
        return (
          <div key={group.name ?? g} className="flex flex-col gap-3">
            {group.name && (
              <div>
                <h3 className="m-0 text-sm font-semibold text-ink-2">{group.name}</h3>
                {group.description && (
                  <p className="m-0 text-xs text-muted-foreground">{group.description}</p>
                )}
              </div>
            )}
            {/*
              The open history follows its tile as a full-width grid item. Dense packing lets the
              tiles after it fill the rest of the tile's row first, so the panel opens right below
              that row, while the DOM (and keyboard) order stays tile → panel → next tile.
            */}
            <div
              className={`isolate grid grid-flow-row-dense gap-3 ${grouped ? GROUP_GRID : FLOW_GRID}`}
            >
              {group.metrics.map((metric) => [
                tile(metric, group, stages),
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
                    onGrainChange={(next) => setView({ grain: next })}
                    onClose={() => setView({ metric: null, grain: null })}
                  />
                ),
              ])}
            </div>
          </div>
        );
      })}
    </section>
  );
}

interface StagesOf {
  /** The headline's stage bar; null when it has no stages or no item has them all. */
  bar: StageBarProps | null;
  /** The swatch colour of a metric that is one of the headline's stages. */
  swatch: (metric: ManifestMetric) => string | undefined;
}

/**
 * The headline's stages (019): its stage metrics, each with a step of the sequential ramp, and the
 * average share of each over the period's items.
 */
function stagesOf(
  group: PageGroup,
  data: SiteData,
  factsOf: (metric: ManifestMetric) => readonly Fact[],
  period: Period,
): StagesOf {
  const headline = group.headline;
  const ids = headline?.stages ?? [];
  const metrics = ids.flatMap((id) => data.manifest.metrics.find((m) => m.id === id) ?? []);
  if (!headline || metrics.length !== ids.length || metrics.length === 0) {
    return { bar: null, swatch: () => undefined };
  }
  const colors = rampSteps(metrics.length).map((step) => `var(--ramp-${step})`);
  const shares = stageShares(factsOf(headline), metrics.map(factsOf), period);
  return {
    bar: shares
      ? { names: metrics.map((m) => m.name), colors, shares, itemNoun: headline.itemNoun }
      : null,
    swatch: (metric) => {
      const index = metrics.indexOf(metric);
      return index >= 0 ? colors[index] : undefined;
    },
  };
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
