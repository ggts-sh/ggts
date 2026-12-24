/**
 * Ellipsis truncation against a TextMeasurer width budget.
 *
 * Binary search on keep length: O(log L) measureWidth calls (and O(L log L)
 * string work) instead of linear scan from the end O(L) measures / O(L²) joins.
 *
 * Assumes measureWidth is non-decreasing in keep length (true for the canonical
 * MetricsTableMeasurer, which sums per-code-point advances and ignores kerning).
 * Under a non-monotonic native measurer the "maximal fitting prefix" is not a
 * contiguous interval; both binary and linear scans are best-effort then.
 */
import type { TextMeasurer } from "./measure.js";

/** The characters of a label, and the width of each prefix with the ellipsis once it is known. */
type Prefixes = { readonly chars: readonly string[]; readonly widths: number[] };

// Free panels lay out similar labels several times, with a different room each time.
const prefixesOfRun = new WeakMap<TextMeasurer, Map<string, Prefixes>>();

/**
 * A measurer for one layout run, which measures each text once. A custom measurer can
 * give other widths in the next run, so that run needs a new one.
 */
export function measurerForOneRun(measurer: TextMeasurer): TextMeasurer {
  const widthsOfSize = new Map<number, Map<string, number>>();
  const forOneRun: TextMeasurer = {
    measureWidth: (text, fontSizePx) => {
      let widths = widthsOfSize.get(fontSizePx);
      if (widths === undefined) widthsOfSize.set(fontSizePx, (widths = new Map<string, number>()));
      let width = widths.get(text);
      if (width === undefined) widths.set(text, (width = measurer.measureWidth(text, fontSizePx)));
      return width;
    },
    measureHeight: (fontSizePx) => measurer.measureHeight(fontSizePx),
  };
  prefixesOfRun.set(forOneRun, new Map());
  return forOneRun;
}

function prefixesOf(
  label: string,
  measurer: TextMeasurer,
  fontSize: number,
  ellipsis: string,
): Prefixes {
  const known = prefixesOfRun.get(measurer);
  // The length tells where the ellipsis ends and the label starts.
  const key = `${fontSize}|${ellipsis.length}|${ellipsis}${label}`;
  let prefixes = known?.get(key);
  if (prefixes === undefined) {
    // oxlint-disable-next-line typescript/no-misused-spread -- code-point split is intentional
    prefixes = { chars: [...label], widths: [] };
    known?.set(key, prefixes);
  }
  return prefixes;
}

/**
 * Shorten `label` so measureWidth(result) ≤ maxWidth, appending `ellipsis` when
 * shortened. Returns `ellipsis` alone when even one code point + ellipsis is too
 * wide. Preserves code-point granularity (astral characters count once).
 */
export function truncateToFit(
  label: string,
  maxWidth: number,
  measurer: TextMeasurer,
  fontSize: number,
  ellipsis: string,
): string {
  if (measurer.measureWidth(label, fontSize) <= maxWidth) return label;
  const { chars, widths } = prefixesOf(label, measurer, fontSize, ellipsis);
  if (chars.length <= 1) return ellipsis;
  const shortened = (keep: number) => chars.slice(0, keep).join("") + ellipsis;

  // Largest keep in [1, chars.length - 1] such that prefix+ellipsis fits.
  let lo = 1;
  let hi = chars.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    widths[mid] ??= measurer.measureWidth(shortened(mid), fontSize);
    if (widths[mid] <= maxWidth) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best === 0 ? ellipsis : shortened(best);
}
