import type { Fact, ItemParts, ManifestMetric, Part, Period } from '@metrics/core';
import { ExternalLinkIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useId, useMemo, useState } from 'react';
import {
  formatSeconds,
  type PartStats,
  partStats,
  type TypicalItem,
  timeTicks,
  typicalItem,
} from './breakdown.ts';
import { loadParts } from './data.ts';

type Parts = ReadonlyMap<string, ItemParts>;
type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; parts: Parts };

const localTime = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Waiting for a runner: a light hatched fill, so it reads as "not working" also without colour. */
const WAITING: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, var(--muted-foreground) 0 1px, transparent 1px 4px)',
  opacity: 0.45,
};

interface BreakdownProps {
  metric: ManifestMetric & { breakdown: NonNullable<ManifestMetric['breakdown']> };
  facts: readonly Fact[];
  period: Period;
}

/**
 * The parts of a metric's items (M9), e.g. a pipeline run's jobs: the typical item as a waterfall
 * (waiting, running, critical path) and every part's statistics over the period.
 */
export function Breakdown({ metric, facts, period }: BreakdownProps) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const path = metric.breakdown.parts;
  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    loadParts(path)
      .then((parts) => live && setState({ status: 'ready', parts }))
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [path]);

  const noun = metric.breakdown.noun;
  if (state.status === 'loading') {
    return <p className="m-0 text-[12.5px] text-muted-foreground">Loading {noun}…</p>;
  }
  if (state.status === 'error') {
    return (
      <p role="alert" className="m-0 text-[12.5px] text-bad">
        Could not load the {noun}.
      </p>
    );
  }
  return <BreakdownView metric={metric} facts={facts} period={period} parts={state.parts} />;
}

function BreakdownView({ metric, facts, period, parts }: BreakdownProps & { parts: Parts }) {
  const typical = useMemo(() => typicalItem(facts, parts, period), [facts, parts, period]);
  const stats = useMemo(() => partStats(facts, parts, period), [facts, parts, period]);
  const noun = metric.breakdown.noun;
  if (!typical) {
    return (
      <p className="m-0 text-[12.5px] text-muted-foreground">
        No {metric.itemNoun} with {noun} in this period.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Waterfall typical={typical} metric={metric} />
      <PartTable stats={stats} metric={metric} />
    </div>
  );
}

const itemSingular = (noun: string) => noun.replace(/s$/, '');

function Waterfall({ typical, metric }: { typical: TypicalItem; metric: ManifestMetric }) {
  const titleId = useId();
  const { fact, item, critical, order, lanes } = typical;
  const onPath = new Set(critical);
  const span = Math.max(1, ...item.parts.map((p) => p.ended));
  const ticks = timeTicks(span);
  const scale = Math.max(span, ticks.at(-1) ?? span);
  const pct = (seconds: number) => (seconds / scale) * 100;
  const noun = metric.breakdown?.noun ?? 'parts';
  const one = itemSingular(metric.itemNoun);

  return (
    <figure aria-labelledby={titleId} className="m-0 flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span>
          <span id={titleId} className="text-[13px] font-semibold">
            Typical {one}: {formatSeconds(fact.value * 3600)}
          </span>
          <span className="block text-[12px] text-muted-foreground">
            The {one} with the median duration in the period, finished{' '}
            {localTime.format(new Date(fact.ts))}. Each row is one of its {noun}.
          </span>
        </span>
        {fact.url && (
          <a
            href={fact.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:underline"
          >
            Open on GitHub
            <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
          </a>
        )}
      </figcaption>

      <ul
        aria-label="Legend"
        className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12px] text-ink-2"
      >
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-4 rounded-[2px]" style={WAITING} />
          Waiting for a runner
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-4 rounded-[2px] bg-muted-foreground/60" />
          Running
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-4 rounded-[2px] bg-primary" />
          Critical path (what the {one} waited for)
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-x-3 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <span aria-hidden="true" />
        <div aria-hidden="true" className="relative h-5 text-[11px] text-muted-foreground">
          {ticks.map((t, i) => (
            <span
              key={t}
              className={`absolute bottom-1 whitespace-nowrap tabular-nums ${
                i === 0
                  ? ''
                  : i === ticks.length - 1 && t >= scale
                    ? '-translate-x-full'
                    : '-translate-x-1/2'
              }`}
              style={{ left: `${pct(t)}%` }}
            >
              {t === 0 ? '0' : formatSeconds(t)}
            </span>
          ))}
        </div>
        <ol className="col-span-2 m-0 grid list-none grid-cols-subgrid p-0">
          {order.map((index, position) => {
            const part = item.parts[index] as Part;
            const previous = item.parts[order[position - 1] ?? -1];
            const laneStarts = lanes.length > 0 && previous?.lane !== part.lane;
            return (
              <WaterfallRow
                key={`${part.lane ?? ''}/${part.name}/${index}`}
                part={part}
                critical={onPath.has(index)}
                lane={laneStarts ? (part.lane ?? '') : null}
                ticks={ticks}
                pct={pct}
              />
            );
          })}
        </ol>
      </div>
    </figure>
  );
}

function WaterfallRow({
  part,
  critical,
  lane,
  ticks,
  pct,
}: {
  part: Part;
  critical: boolean;
  lane: string | null;
  ticks: number[];
  /** Seconds → percent of the track. */
  pct: (seconds: number) => number;
}) {
  const [hover, setHover] = useState(false);
  const wait = part.started - part.queued;
  const ran = part.ended - part.started;
  const text = `${part.name}: ${wait > 0 ? `waited ${formatSeconds(wait)}, ` : ''}ran ${formatSeconds(ran)}, done at ${formatSeconds(part.ended)}${critical ? ' · critical path' : ''}`;
  return (
    <>
      {lane !== null && (
        <li
          aria-hidden="true"
          className="col-span-2 pt-2 pb-0.5 text-[11.5px] font-semibold text-ink-2"
        >
          {lane}
        </li>
      )}
      <li
        className="col-span-2 grid grid-cols-subgrid items-center rounded-sm hover:bg-muted"
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        <span className="sr-only">{text}</span>
        <span
          aria-hidden="true"
          title={part.name}
          className={`truncate py-[3px] pl-1 text-[12px] ${critical ? 'font-medium text-foreground' : 'text-ink-2'}`}
        >
          {part.name}
        </span>
        <span aria-hidden="true" className="relative h-[18px]">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute inset-y-0 w-px bg-grid"
              style={{ left: `${pct(t)}%` }}
            />
          ))}
          {wait > 0 && (
            <span
              className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-l-[2px]"
              style={{ ...WAITING, left: `${pct(part.queued)}%`, width: `${pct(wait)}%` }}
            />
          )}
          <span
            className={`absolute top-1/2 h-2.5 min-w-[2px] -translate-y-1/2 rounded-[2px] ${
              critical ? 'bg-primary' : 'bg-muted-foreground/60'
            }`}
            style={{ left: `${pct(part.started)}%`, width: `${pct(ran)}%` }}
          />
          {hover && (
            <span
              className="pointer-events-none absolute bottom-full z-20 mb-1 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-[11.5px] text-popover-foreground shadow-sm"
              // Bars in the right half get their tooltip ending at the bar, so it stays inside.
              style={
                pct(part.started) > 50
                  ? { right: `${100 - pct(part.ended)}%` }
                  : { left: `${pct(part.queued)}%` }
              }
            >
              {text}
            </span>
          )}
        </span>
      </li>
    </>
  );
}

/** A change of a part's median against the previous period, e.g. "↑ 12 s"; within 5% it is "≈". */
function changeOf(s: PartStats): { text: string; label: string; className: string } {
  if (s.previousMedian === null) {
    return {
      text: '—',
      label: 'no runs in the previous period',
      className: 'text-muted-foreground',
    };
  }
  const delta = s.median - s.previousMedian;
  if (Math.abs(delta) <= Math.max(1, s.previousMedian * 0.05)) {
    return { text: '≈', label: 'about the same', className: 'text-muted-foreground' };
  }
  const slower = delta > 0;
  return {
    text: `${slower ? '↑' : '↓'} ${formatSeconds(Math.abs(delta))}`,
    label: `${formatSeconds(Math.abs(delta))} ${slower ? 'slower' : 'faster'}`,
    className: slower ? 'text-bad' : 'text-good',
  };
}

function PartTable({ stats, metric }: { stats: PartStats[]; metric: ManifestMetric }) {
  const noun = metric.breakdown?.noun ?? 'parts';
  const head = 'py-1 pl-3 text-right font-medium whitespace-nowrap';
  const cell = 'py-1 pl-3 text-right whitespace-nowrap';
  const titleId = useId();
  // Lanes only tell parts apart when there are several (a pipeline of several workflows).
  const lanes = new Set(stats.map((s) => s.lane ?? '')).size > 1;
  return (
    <div className="flex flex-col gap-1">
      {/* Outside the scrolling table, so it wraps to the panel's width on a phone. */}
      <div>
        <h3 id={titleId} className="m-0 text-[13px] font-semibold">
          All {noun} in the period
        </h3>
        <p className="m-0 text-[12px] text-muted-foreground">
          Slowest first. Times are running times; wait is the time before a runner picked the{' '}
          {itemSingular(noun)} up.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table
          aria-labelledby={titleId}
          className="w-full border-collapse text-[12.5px] tabular-nums"
        >
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="py-1 font-medium">
                {noun.charAt(0).toUpperCase() + noun.slice(1, -1)}
              </th>
              <th scope="col" className={head}>
                Median
              </th>
              <th scope="col" className={head}>
                Slowest 10%
              </th>
              <th scope="col" className={head}>
                Wait
              </th>
              <th scope="col" className={head}>
                On critical path
              </th>
              <th scope="col" className={head}>
                vs previous
              </th>
              <th scope="col" className={head}>
                {metric.itemNoun}
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => {
              const change = changeOf(s);
              return (
                <tr
                  key={`${s.lane ?? ''}/${s.name}`}
                  className="border-t border-black/5 dark:border-white/10"
                >
                  <th
                    scope="row"
                    className="max-w-[11rem] truncate py-1 text-left font-normal sm:max-w-[22rem]"
                    title={s.name}
                  >
                    {lanes && s.lane && <span className="text-muted-foreground">{s.lane} · </span>}
                    {s.name}
                  </th>
                  <td className={cell}>{formatSeconds(s.median)}</td>
                  <td className={cell}>{formatSeconds(s.p90)}</td>
                  <td className={cell}>{formatSeconds(s.wait)}</td>
                  <td className={cell}>{Math.round(s.critical * 100)}%</td>
                  <td className={`${cell} ${change.className}`}>
                    <span aria-hidden="true">{change.text}</span>
                    <span className="sr-only">{change.label}</span>
                  </td>
                  <td className={cell}>{s.runs.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
