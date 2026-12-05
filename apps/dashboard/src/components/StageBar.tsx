import { useId } from 'react';
import { formatShare, type StageShares } from '../stages.ts';

export interface StageBarProps {
  /** Stage names in order, e.g. "Coding time". */
  names: readonly string[];
  /** CSS colour of each stage (the swatch on its own tile uses the same). */
  colors: readonly string[];
  shares: StageShares;
  /** Plural noun of the items, e.g. "PRs". */
  itemNoun: string;
}

/**
 * Where the time goes (019): one bar split into the stages' average shares, with a legend that
 * names each stage and its share, so colour is never the only signal.
 */
export function StageBar({ names, colors, shares, itemNoun }: StageBarProps) {
  const titleId = useId();
  return (
    <figure aria-labelledby={titleId} className="m-0 flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
        <span id={titleId} className="font-semibold text-foreground">
          Where the time goes
        </span>
        <span className="text-muted-foreground">
          Average share per item · {shares.count.toLocaleString()} {itemNoun}
        </span>
      </figcaption>
      <div aria-hidden="true" className="flex h-3 gap-0.5">
        {shares.shares.map((share, i) => (
          <span
            key={names[i]}
            className="min-w-1 rounded-[3px]"
            style={{ flex: `${share} 1 0`, background: colors[i] }}
          />
        ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-ink-2">
        {shares.shares.map((share, i) => (
          <li key={names[i]} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-[2px]"
              style={{ background: colors[i] }}
            />
            {names[i]}
            <span className="font-semibold text-foreground tabular-nums">{formatShare(share)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
