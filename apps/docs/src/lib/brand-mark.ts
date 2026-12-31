/**
 * The ggts mark: two axes and three points. The geometry sits on a 28 px grid,
 * so each edge is sharp at 28 px. `static/favicon.svg` has the same mark on a
 * 16 px grid.
 */
export const BRAND_MARK_SIZE = 28;

/** Axes, then the points from low to high. The last point has the accent color. */
export const BRAND_MARK_AXES = "M2 2h3v21h21v3H2z";
export const BRAND_MARK_POINTS = [
  { cx: 10.5, cy: 17.5, r: 2.5 },
  { cx: 16.5, cy: 11.5, r: 2.5 },
  { cx: 22.5, cy: 5.5, r: 3.5 },
] as const;
