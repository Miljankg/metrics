// The outline of an open tile and its history panel as one shape, like a folder tab: the tile on
// top, joined to the panel below it through the grid gap. One SVG path draws it, so there are no
// seams between separate borders, and every corner is rounded — inward where the tile meets the
// panel's top edge. Pure, so the geometry is unit-tested.

/** Rectangles in the panel's frame: x from the panel's left edge, y from the panel's top edge. */
export interface TabGeometry {
  /** Panel size. */
  width: number;
  height: number;
  /** The tile's left and right edges and its top (negative: the tile is above the panel). */
  tileLeft: number;
  tileRight: number;
  tileTop: number;
}

/** Outer corner radius (the cards' 0.75rem) and the inward radius where tile and panel meet. */
export const CORNER = 12;
export const FILLET = 8;
/** Closer than this to a panel edge, the tile's side runs straight into the panel's side. */
const FLUSH = 2;

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * The path, clockwise from the tile's top-left corner. Coordinates are offset by half a pixel, so
 * the 1px stroke covers exactly the border it replaces.
 */
export function tabOutline(g: TabGeometry): string {
  const h = 0.5;
  const [left, right, top, bottom] = [h, g.width - h, h, g.height - h];
  const [tl, tr, tt] = [g.tileLeft + h, g.tileRight - h, g.tileTop + h];
  const flushLeft = Math.abs(g.tileLeft) < FLUSH;
  const flushRight = Math.abs(g.width - g.tileRight) < FLUSH;
  const r = CORNER;
  const f = FILLET;
  const arc = (radius: number, sweep: 0 | 1, x: number, y: number) =>
    `A${radius} ${radius} 0 0 ${sweep} ${n(x)} ${n(y)}`;

  const d = [
    `M${n(tl)} ${n(tt + r)}`,
    arc(r, 1, tl + r, tt),
    `H${n(tr - r)}`,
    arc(r, 1, tr, tt + r),
  ];
  if (flushRight) d.push(`V${n(bottom - r)}`);
  else
    d.push(
      `V${n(top - f)}`,
      arc(f, 0, tr + f, top),
      `H${n(right - r)}`,
      arc(r, 1, right, top + r),
      `V${n(bottom - r)}`,
    );
  d.push(arc(r, 1, right - r, bottom), `H${n(left + r)}`, arc(r, 1, left, bottom - r));
  if (!flushLeft)
    d.push(`V${n(top + r)}`, arc(r, 1, left + r, top), `H${n(tl - f)}`, arc(f, 0, tl, top - f));
  d.push('Z');
  return d.join(' ');
}
