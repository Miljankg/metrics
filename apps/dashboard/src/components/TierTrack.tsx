import type { TierTone } from '../tier.ts';

const TONE_FILL: Record<TierTone, string> = {
  good: 'bg-status-good',
  warn: 'bg-status-warn',
  critical: 'bg-status-critical',
};

interface TierTrackProps {
  count: number;
  index: number;
  tone: TierTone;
  /** Marker position across the track, 0 to 1 (see tierPosition). */
  at: number;
}

/**
 * The tier scale as a bullet track: one equal band per level, best on the left, the current band
 * in its status colour and a marker where the value sits inside it. Decorative: the tier name and
 * level are written next to it.
 */
export function TierTrack({ count, index, tone, at }: TierTrackProps) {
  return (
    <span aria-hidden="true" className="relative flex h-3 w-full min-w-24 items-center gap-0.5">
      {Array.from({ length: count }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions on a scale
          key={i}
          className={`h-1.5 flex-1 rounded-full ${
            i === index ? TONE_FILL[tone] : 'bg-black/10 dark:bg-white/15'
          }`}
        />
      ))}
      <span
        className="absolute top-0 h-3 w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
        style={{ left: `${at * 100}%` }}
      />
    </span>
  );
}
