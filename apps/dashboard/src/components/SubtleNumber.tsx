import { type CSSProperties, useState } from 'react';

interface Change {
  text: string;
  value: number | null;
  /** The text before the last change; null before any change. */
  from: string | null;
  dir: 1 | -1;
  /** Counts changes; a new key restarts the animation. */
  key: number;
}

/** A character of the shown text, and the one it replaced when it changed (transitions.dev 36). */
export interface DigitSlot {
  char: string;
  /** Present when this character changed; `''` when the text changed length (nothing to fade out). */
  old?: string;
}

/**
 * Which characters changed between two renderings of a number. With the same length, only the
 * characters that differ get a slot; with a different length every character is new.
 */
export function digitSlots(previous: string | null, next: string): DigitSlot[] {
  if (previous === null || previous === next) return [...next].map((char) => ({ char }));
  if (previous.length !== next.length) return [...next].map((char) => ({ char, old: '' }));
  return [...next].map((char, i) => (previous[i] === char ? { char } : { char, old: previous[i] }));
}

interface SubtleNumberProps {
  /** The formatted number, e.g. "38" or "1.4". */
  text: string;
  /** The number behind it, to know whether it rose or fell; null when there is none. */
  value: number | null;
  className?: string;
}

/**
 * A number that changes quietly: changed digits cross-fade in place, rising when the value goes up
 * and falling when it goes down. The old digit is drawn by CSS, so the text is always the new number.
 */
export function SubtleNumber({ text, value, className }: SubtleNumberProps) {
  // The previous rendering, kept in state (React's "information from previous renders" pattern).
  const [change, setChange] = useState<Change>({ text, value, from: null, dir: 1, key: 0 });
  if (change.text !== text) {
    const rose = value === null || change.value === null || value >= change.value;
    setChange({ text, value, from: change.text, dir: rose ? 1 : -1, key: change.key + 1 });
  }

  const { from, dir, key } = change;
  const animating = key > 0;
  const slots = digitSlots(from, text);
  return (
    <span
      key={key}
      className={`t-subtle-number${animating ? ' is-animating' : ''}${className ? ` ${className}` : ''}`}
      style={{ '--subtle-dir': dir } as CSSProperties}
    >
      {slots.map((slot, i) =>
        slot.old === undefined ? (
          slot.char
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: one slot per character position
          <span key={i} className="t-subtle-slot">
            {slot.old && <span className="t-subtle-old" data-digit={slot.old} aria-hidden="true" />}
            <span className="t-subtle-new">{slot.char}</span>
          </span>
        ),
      )}
    </span>
  );
}
