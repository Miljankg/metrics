import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { digitSlots, SubtleNumber } from './SubtleNumber.tsx';

describe('digitSlots', () => {
  it('marks only the characters that changed, with the digit they replace', () => {
    expect(digitSlots('1.4', '1.6')).toEqual([
      { char: '1' },
      { char: '.' },
      { char: '6', old: '4' },
    ]);
  });

  it('treats every character as new when the length changes, and none before a change', () => {
    expect(digitSlots('38', '2.1')).toEqual([
      { char: '2', old: '' },
      { char: '.', old: '' },
      { char: '1', old: '' },
    ]);
    expect(digitSlots(null, '38')).toEqual([{ char: '3' }, { char: '8' }]);
  });
});

describe('SubtleNumber', () => {
  it('shows plain text first, then animates changed digits while the text stays the new number', () => {
    const { container, rerender } = render(<SubtleNumber text="38" value={38} />);
    const number = () => container.querySelector('.t-subtle-number') as HTMLElement;
    expect(number()).toHaveTextContent(/^38$/);
    expect(number()).not.toHaveClass('is-animating');

    rerender(<SubtleNumber text="36" value={36} />);
    expect(number()).toHaveTextContent(/^36$/);
    expect(number()).toHaveClass('is-animating');
    const old = container.querySelector('.t-subtle-old');
    expect(old).toHaveAttribute('data-digit', '8');
    expect(old).toHaveAttribute('aria-hidden', 'true');
    // Falling: the digits move down.
    expect(number().style.getPropertyValue('--subtle-dir')).toBe('-1');

    rerender(<SubtleNumber text="40" value={40} />);
    expect(number().style.getPropertyValue('--subtle-dir')).toBe('1');
  });
});
