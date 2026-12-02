import { describe, expect, it } from 'vitest';
import { tabOutline } from './tab-outline.ts';

// A 1000 × 400 panel; tiles 240 wide, 12 px gap, the tile 220 px tall ending one gap above the panel.
const base = { width: 1000, height: 400, tileTop: -232 };

describe('tabOutline', () => {
  it('joins a middle tile with inward curves on both sides and rounds every outer corner', () => {
    expect(tabOutline({ ...base, tileLeft: 252, tileRight: 492 })).toBe(
      [
        'M252.5 -219.5 A12 12 0 0 1 264.5 -231.5 H479.5 A12 12 0 0 1 491.5 -219.5',
        'V-7.5 A8 8 0 0 0 499.5 0.5 H987.5 A12 12 0 0 1 999.5 12.5 V387.5',
        'A12 12 0 0 1 987.5 399.5 H12.5 A12 12 0 0 1 0.5 387.5',
        'V12.5 A12 12 0 0 1 12.5 0.5 H244.5 A8 8 0 0 0 252.5 -7.5 Z',
      ].join(' '),
    );
  });

  it('runs a first-column tile straight into the panel side', () => {
    const d = tabOutline({ ...base, tileLeft: 0, tileRight: 240 });
    expect(d).toMatch(/A8 8 0 0 0 247\.5 0\.5/); // inward curve on the right only
    expect(d).not.toMatch(/A8 8 0 0 0 0\.5/);
    expect(d.endsWith('A12 12 0 0 1 0.5 387.5 Z')).toBe(true); // closes straight up the left side
  });

  it('runs a last-column tile straight into the panel side', () => {
    const d = tabOutline({ ...base, tileLeft: 760, tileRight: 1000 });
    expect(d).toMatch(/A12 12 0 0 1 999\.5 -219\.5 V387\.5/);
    expect(d).toMatch(/A8 8 0 0 0 760\.5 -7\.5 Z$/);
  });

  it('draws one card when the tile spans the panel (one column on a phone)', () => {
    expect(tabOutline({ ...base, tileLeft: 0, tileRight: 1000 })).not.toMatch(/A8/);
  });
});
