import { describe, expect, it } from 'vitest';
import { snapTab, tabOutline } from './tab-outline.ts';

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

describe('snapTab', () => {
  // A centred page and 1fr columns put boxes between pixels, e.g. the panel at x = 64.5.
  const panel = { left: 64.5, top: 510, right: 1360.5, bottom: 878 };
  const tile = { left: 587.6875, top: 184.25, right: 837.296875, bottom: 498 };

  it('puts every edge on the pixel the browser paints the borders on', () => {
    const { geometry, shiftX, shiftY, stroke } = snapTab(panel, tile, 1);
    expect(geometry).toEqual({
      width: 1296,
      height: 368,
      tileLeft: 523,
      tileRight: 772,
      tileTop: -326,
    });
    expect([shiftX, shiftY, stroke]).toEqual([0.5, 0, 1]);
    expect(tabOutline(geometry, stroke)).toMatch(/^M523\.5 -313\.5 /);
  });

  it('snaps to device pixels and keeps the stroke one device pixel at 125% zoom', () => {
    const { geometry, stroke } = snapTab(panel, tile, 1.25);
    expect(geometry.tileLeft * 1.25).toBeCloseTo(Math.round(geometry.tileLeft * 1.25));
    expect(stroke).toBe(0.8);
  });

  it('uses two device pixels on a 2x screen, like a 1px border', () => {
    expect(snapTab(panel, tile, 2).stroke).toBe(1);
  });
});
