import { useState } from 'react';
import type { TrendPoint } from '../tile.ts';

interface SparklineProps {
  points: readonly TrendPoint[];
  /** The tooltip text of a point, e.g. "Week of Nov 3 · 7.4 h · 12 PRs". */
  tooltip: (point: TrendPoint) => string;
  /** Accessible summary of the whole line. */
  label: string;
  onClick?: () => void;
  /** Overrides the height, e.g. `h-16` for a headline tile. */
  className?: string;
}

const HEIGHT = 32;
const PAD = 3;

/**
 * A tile's trend: one point per week, earlier weeks in the de-emphasis colour and the weeks of
 * the selected period in the accent (dataviz stat-tile contract). Hover shows a week's value; the
 * history panel's table has the same values for keyboard and screen-reader use.
 */
export function Sparkline({ points, tooltip, label, onClick, className }: SparklineProps) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) =>
    max === min ? HEIGHT / 2 : HEIGHT - PAD - ((v - min) / (max - min)) * (HEIGHT - 2 * PAD);

  // A path through the points that pass `keep`, broken where a week has no value.
  const path = (keep: (i: number) => boolean) => {
    let d = '';
    let pen = false;
    points.forEach((p, i) => {
      if (p.value === null || !keep(i)) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`;
      pen = true;
    });
    return d;
  };
  const firstCurrent = points.findIndex((p) => p.current);
  // The accent starts one week early, so it joins the context line.
  const current = path((i) => firstCurrent >= 0 && i >= firstCurrent - 1);
  const lastIndex = points.findLastIndex((p) => p.value !== null);
  const last = points[lastIndex];
  const shown = hover === null ? null : points[hover];

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the tile's history button is the keyboard path
    <div
      role="img"
      aria-label={label}
      className={`relative z-10 w-full cursor-pointer ${className ?? 'h-8'}`}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const at = (event.clientX - box.left) / box.width;
        setHover(Math.max(0, Math.min(points.length - 1, Math.round(at * (points.length - 1)))));
      }}
      onPointerLeave={() => setHover(null)}
      onClick={onClick}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 100 ${HEIGHT}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <path
          d={path(() => true)}
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="stroke-muted-foreground/35"
        />
        <path
          d={current}
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="stroke-primary"
        />
      </svg>
      {last?.value != null && hover === null && <Dot left={x(lastIndex)} top={y(last.value)} />}
      {shown && hover !== null && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-border"
            style={{ left: `${x(hover)}%` }}
          />
          {shown.value !== null && <Dot left={x(hover)} top={y(shown.value)} />}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full z-20 mb-1.5 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-2xs text-popover-foreground shadow-sm"
            style={tooltipPlace(x(hover))}
          >
            {tooltip(shown)}
          </span>
        </>
      )}
    </div>
  );
}

function Dot({ left, top }: { left: number; top: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
      style={{ left: `${left}%`, top: `${(top / HEIGHT) * 100}%` }}
    />
  );
}

/** Keeps the tooltip inside the tile near either end. */
function tooltipPlace(left: number) {
  if (left < 25) return { left: 0 };
  if (left > 75) return { right: 0 };
  return { left: `${left}%`, transform: 'translateX(-50%)' };
}
