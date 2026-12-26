/**
 * Shared pure primitives consumed by both `@ggts-sh/spec` and `@ggts-sh/core`.
 *
 * Kept free of TypeBox and `temporal-polyfill` so render-path and validation
 * callers share one coercion, discrete key codec, and stat-column catalog
 * without duplicated clones.
 */
import type { StatName } from "./schema-catalog.js";
import { isoEpochMs } from "./temporal-parse.js";

/** One context-free numeric reading. Column temporal conversion uses parseTemporalColumn(). */
export function cellToNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string") {
    const epoch = isoEpochMs(value);
    if (epoch !== undefined) return epoch;
    const numeric = Number(value);
    return value.trim() === "" ? Number.NaN : numeric;
  }
  return Number.NaN;
}

/**
 * Canonical discrete scale key codec.
 *
 * Format:
 *   plain string  -> unchanged, unless starting with '@', then one extra '@'
 *   number        -> '@n:' + String(v) ('@n:NaN' and '@n:-0' special-cased)
 *   boolean       -> '@b:true' | '@b:false'
 *   bigint        -> '@i:' + v.toString()
 *   Date          -> '@d:' + epoch millis ('@d:NaN' for invalid dates)
 *   null          -> '@null'
 *   undefined     -> '@undefined'
 *
 * Throws `TypeError` for non-primitive objects other than `Date` and `null`.
 */
export function encodeKey(value: unknown): string {
  switch (typeof value) {
    case "string":
      return value.startsWith("@") ? "@" + value : value;
    case "number":
      if (Number.isNaN(value)) return "@n:NaN";
      if (Object.is(value, -0)) return "@n:-0";
      return "@n:" + String(value);
    case "boolean":
      return "@b:" + String(value);
    case "bigint":
      return "@i:" + value.toString();
    case "undefined":
      return "@undefined";
    default:
      if (value === null) return "@null";
      if (value instanceof Date) {
        const t = value.getTime();
        return "@d:" + (Number.isNaN(t) ? "NaN" : String(t));
      }
      throw new TypeError(
        `Cannot encode discrete scale key of type ${Object.prototype.toString.call(value)}; ` +
          `discrete domains accept string | number | boolean | bigint | Date | null | undefined`,
      );
  }
}

/**
 * y-channel `{ stat }` columns each stat exposes.
 *
 * Total over `StatName`, so a new stat is a compile error here rather than a
 * silent empty row at the read site (#1042). An empty array means the stat
 * writes y as a frame coordinate and publishes no y-mappable column.
 */
export const STAT_Y_COLUMNS: Record<StatName, readonly string[]> = {
  identity: [],
  unique: [],
  manual: [],
  count: ["count"],
  bin: ["count", "density", "ncount", "ndensity"],
  density: ["density", "count", "scaled", "ndensity"],
  ydensity: ["density", "count", "scaled", "violinwidth"],
  // density_2d writes isoline x/y; level/density are after_stat, not y columns.
  density_2d: [],
  density_2d_filled: [],
  // stackpos only — count is not a valid y (would collapse the stack; #803)
  bindot: ["stackpos"],
  smooth: [],
  boxplot: [],
  summary: [],
  // y is a required *input* to stat_sum — do not publish n/prop on y.
  sum: [],
  function: ["y"],
  ecdf: ["ecdf"],
  // y/ymin/ymax are field-mapped measure outputs (not {stat} y columns).
  summary_bin: [],
  // y is the rolling summary (a measure output, not a {stat} y column).
  summary_rolling: [],
  // Contour writes x/y as frame coordinates; after_stat level is not a y column.
  contour: [],
  // The rest write y straight into the frame, so nothing is y-mappable.
  connect: [],
  align: [],
  ellipse: [],
  // 2-d bins put y on the cell centre; counts go to colour/fill (STAT_COLOR_COLUMNS).
  bin_hex: [],
  bin_2d: [],
  quantile: [],
  sf: [],
  sf_coordinates: [],
  // qq publishes theoretical/sample as frame x/y, not as mappable columns.
  qq: [],
  qq_line: [],
};

/**
 * color/fill `{ stat }` columns each stat exposes. Stats absent from this map
 * publish nothing for color/fill — bind emits `stat-channel-unsupported` (#915).
 */
export const STAT_COLOR_COLUMNS: Partial<Record<StatName, readonly string[]>> = {
  bin: ["count", "density", "ncount", "ndensity"],
  bin_2d: ["count", "density", "ncount", "ndensity"],
  bin_hex: ["count", "density", "ncount", "ndensity"],
  count: ["count"],
  density: ["density", "count", "scaled", "ndensity"],
  density_2d: ["level", "density"],
  density_2d_filled: ["level", "density"],
};
