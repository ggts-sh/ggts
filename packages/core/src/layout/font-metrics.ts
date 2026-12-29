/**
 * GENERATED METRICS TABLE — do not hand-edit numbers.
 *
 * Generation workflow (documented for M0c):
 *  1. cd spikes/browser
 *  2. bunx vitest run --project browser -t "generates the metrics table"
 *     (on this machine: run with an arm64 node — see decision record 0003)
 *  3. Copy the JSON between __METRICS_TABLE_START__ / __METRICS_TABLE_END__
 *     from the test output into FONT_METRICS below (or regenerate this file
 *     with the same escaping). M1 follow-up: emit script + regeneration inside
 *     the pinned Playwright container against a self-hosted font.
 *  4. Re-run the full browser project: the "checked-in table matches" test
 *     asserts every per-character advance matches a fresh measurement, so a
 *     stale or hand-edited table fails on the generating environment.
 *
 * Each glyph advance in Helvetica at 100px is an exact integer multiple of
 * 100 / 2048 em units (TrueType 2048 UPEM). Storing characters grouped by
 * integer unit count unpacks to bit-identical IEEE-754 doubles at ~10x smaller
 * bundle size.
 */
import type { MetricsTable } from "./measure.js";
import { DEFAULT_FONT_STACK } from "./measure.js";

const GEOMETRIC_SHAPES_START = 0x25a0;
const GEOMETRIC_SHAPES_END = 0x25ff;
const SYMBOL_ADVANCE = 100;
const UPEM = 2048;

/** Exact 2048-UPEM integer advance buckets -> characters sharing that advance. */
const ADVANCE_BUCKETS: readonly (readonly [number, string])[] = [
  [0, "\u00AD"],
  [285, "\u2009"],
  [391, "'"],
  [455, "ijl\u2018\u2019"],
  [532, "|\u00A6"],
  [569, " !,./:;I[\\]ft\u00A0\u00B7\u00CC\u00CD\u00CE\u00CF\u00EC\u00ED\u00EE\u00EF"],
  [682, "()-`r\u00A1\u00A8\u00AF\u00B2\u00B3\u00B4\u00B8\u00B9\u201C\u201D"],
  [684, "{}"],
  [727, '"'],
  [748, "\u00BA"],
  [758, "\u00AA"],
  [797, "*"],
  [819, "\u00B0"],
  [961, "^"],
  [1024, "Jcksvxyz\u00E7\u00FD\u00FF"],
  [1100, "\u00B6"],
  [1124, "\u00B1\u00F7\u2264\u2265"],
  [
    1139,
    "0123456789#$?L_abdeghnopqu\u00A2\u00A3\u00A4\u00A5\u00A7\u00AB\u00BB\u00E0\u00E1\u00E2\u00E3\u00E4\u00E5\u00E8\u00E9\u00EA\u00EB\u00F0\u00F1\u00F2\u00F3\u00F4\u00F5\u00F6\u00F9\u00FA\u00FB\u00FC\u00FE\u2013",
  ],
  [1180, "\u00B5"],
  [1196, "+<=>~\u00AC\u00D7\u2212"],
  [1251, "FTZ\u00BF\u00DF\u00F8"],
  [1366, "&ABEKPSVXY\u00C0\u00C1\u00C2\u00C3\u00C4\u00C5\u00C8\u00C9\u00CA\u00CB\u00DD\u00DE"],
  [1479, "CDHNRUw\u00C7\u00D0\u00D1\u00D9\u00DA\u00DB\u00DC"],
  [1509, "\u00A9\u00AE"],
  [1524, "\u20AC"],
  [1593, "GOQ\u00D2\u00D3\u00D4\u00D5\u00D6\u00D8"],
  [1706, "Mm"],
  [1708, "\u00BC\u00BD\u00BE"],
  [1821, "%\u00E6"],
  [1933, "W"],
  [2048, "\u00C6\u2014\u2026"],
  [2079, "@"],
];

function buildAdvances(): Record<string, number> {
  const advances: Record<string, number> = {};
  for (const [units, chars] of ADVANCE_BUCKETS) {
    const advance = (units * 100) / UPEM;
    for (const ch of chars) advances[ch] = advance;
  }
  for (let codePoint = GEOMETRIC_SHAPES_START; codePoint <= GEOMETRIC_SHAPES_END; codePoint++) {
    advances[String.fromCodePoint(codePoint)] = SYMBOL_ADVANCE;
  }
  return advances;
}

export const FONT_METRICS: MetricsTable = {
  fontStack: DEFAULT_FONT_STACK,
  refSize: 100,
  ascent: 92,
  descent: 23,
  defaultAdvance: (1139 * 100) / UPEM,
  symbolAdvance: SYMBOL_ADVANCE,
  advances: /* @__PURE__ */ buildAdvances(),
};
