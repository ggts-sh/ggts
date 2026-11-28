/**
 * TextMeasurer contract + the canonical deterministic measurer
 * (graduated from the M0a-3 spike, decision 0003).
 *
 * Per the plan's "Measurement contract": the pure metrics-table measurer is the
 * *canonical deterministic* measurer (CI, VR, SSR, agents); browser-canvas
 * measurement is *native mode* and documented as non-identical. Scene
 * equivalence claims apply per-measurer, never across measurers.
 *
 * KERNING IS IGNORED by design: the metrics-table measurer sums per-character
 * advance widths. Real text shaping applies kerning pairs (e.g. "To", "Av"),
 * so native canvas widths are usually slightly *narrower* than the table's
 * sum. The drift was quantified in the M0a-3 spike (max 1.55px, always in the
 * safe/wide direction) and is absorbed by margin quantization (see layout.ts).
 */

export interface TextMeasurer {
  /** Advance width of `text` in px when set at `fontSizePx` in the default font stack. */
  measureWidth(text: string, fontSizePx: number): number;
  /** Line box height (ascent + descent) in px at `fontSizePx`. */
  measureHeight(fontSizePx: number): number;
}

/**
 * Font stack the metrics table is generated against. The browser table
 * generator and the drift test must use exactly this string.
 * Helvetica/Arial are near metric-compatible, which keeps cross-platform
 * drift low until we self-host a pinned font (planned for VR anyway).
 */
export const DEFAULT_FONT_STACK = "Helvetica, Arial, sans-serif";

export interface MetricsTable {
  /** Font stack the table was measured against (must equal DEFAULT_FONT_STACK). */
  fontStack: string;
  /** Reference font size in px the advances were measured at. */
  refSize: number;
  /** fontBoundingBoxAscent at refSize. */
  ascent: number;
  /** fontBoundingBoxDescent at refSize. */
  descent: number;
  /** Advance used for characters not in the table (px at refSize). */
  defaultAdvance: number;
  /** Advance used for non-ASCII symbols not in `advances` (px at refSize). */
  symbolAdvance?: number;
  /** Per-character advance widths in px at refSize. */
  advances: Record<string, number>;
}

/**
 * Primary font families whose rendered advance widths match (or are narrower
 * than) the Helvetica reference table, so no extra width safety factor is needed.
 */
const BASELINE_FONT_FAMILIES = new Set([
  "helvetica",
  "helvetica neue",
  "arial",
  "arial narrow",
  "roboto condensed",
]);

/** Sans/serif families systematically ~12-14% wider than Helvetica in Chromium. */
const WIDE_FONT_FAMILIES = new Set(["dejavu sans", "dejavu serif", "verdana", "tahoma", "geneva"]);

const MONOSPACE_FAMILY_RE =
  /(?:^|[\s-])mono(?:space)?\b|\b(?:courier|consolas|menlo|monaco|fira code|source code pro)\b/;

const DEFAULT_NON_BASELINE_WIDTH_SCALE = 1.12;
const WIDE_FAMILY_WIDTH_SCALE = 1.14;
const MONOSPACE_WIDTH_SCALE = 1.25;

function primaryFontFamily(fontFamily: string): string {
  const first = fontFamily.split(",")[0] ?? "";
  return first
    .trim()
    .replaceAll(/^["']|["']$/g, "")
    .trim()
    .replaceAll(/\s+/g, " ")
    .toLowerCase();
}

function fontWidthFactor(fontFamily: string): number {
  const primary = primaryFontFamily(fontFamily);
  if (primary === "" || BASELINE_FONT_FAMILIES.has(primary)) return 1;
  if (MONOSPACE_FAMILY_RE.test(primary)) return MONOSPACE_WIDTH_SCALE;
  if (WIDE_FONT_FAMILIES.has(primary)) return WIDE_FAMILY_WIDTH_SCALE;
  return DEFAULT_NON_BASELINE_WIDTH_SCALE;
}

const NON_ASCII_SYMBOL_RE = /^\p{S}$/u;

function isNonAsciiSymbol(ch: string): boolean {
  const codePoint = ch.codePointAt(0);
  return codePoint !== undefined && codePoint > 0x7f && NON_ASCII_SYMBOL_RE.test(ch);
}

/**
 * Canonical deterministic measurer: per-character advance table measured at a
 * reference size, scaled linearly to the requested size. Linear scaling is
 * exact for scalable outline fonts as long as the browser doesn't hint canvas
 * text (Chromium doesn't); residual error is quantified in the drift test.
 *
 * When `fontFamily` is supplied and differs from `table.fontStack`, a
 * conservative per-family width factor prevents under-estimating wider
 * non-Helvetica fonts (e.g. Mona Sans, Inter, DejaVu Sans).
 */
export class MetricsTableMeasurer implements TextMeasurer {
  private readonly widthScale: number;

  constructor(
    private readonly table: MetricsTable,
    fontFamily?: string,
  ) {
    this.widthScale =
      fontFamily === undefined || fontFamily === table.fontStack ? 1 : fontWidthFactor(fontFamily);
  }

  measureWidth(text: string, fontSizePx: number): number {
    const { advances, defaultAdvance, symbolAdvance, refSize } = this.table;
    let sum = 0;
    // Iterate by code point so astral chars count once.
    for (const ch of text) {
      sum +=
        advances[ch] ??
        (symbolAdvance !== undefined && isNonAsciiSymbol(ch) ? symbolAdvance : defaultAdvance);
    }
    return (sum * fontSizePx * this.widthScale) / refSize;
  }

  measureHeight(fontSizePx: number): number {
    const { ascent, descent, refSize } = this.table;
    return ((ascent + descent) * fontSizePx) / refSize;
  }
}
