/**
 * ICU-free `toLocaleString("en-US", { minimumFractionDigits: d,
 * maximumFractionDigits: d, useGrouping })` for finite numbers.
 *
 * `toLocaleString` is the single hottest leaf in small-chart renders
 * (per-tick-label ICU calls are ~20% of a stacked-bars pipeline run).
 *
 * Rounding must match ICU, which rounds the SHORTEST decimal
 * representation of the double half-up (1.005 → "1.01" even though the
 * stored binary value is 1.00499999…). `toFixed` rounds the binary value,
 * and the two differ only when the shortest form is a tie. The digits of a
 * tie therefore go up by one as an integer. Values whose shortest repr is
 * exponential (|v| < 1e-6 or ≥ 1e21) delegate to ICU.
 *
 * Package-internal; not exported from the package barrel.
 */

function roundShortestDecimal(abs: number, decimals: number): string | null {
  const repr = String(abs);
  if (repr.includes("e")) return null;
  const dot = repr.indexOf(".");
  const fractionDigits = dot === -1 ? 0 : repr.length - dot - 1;
  if (fractionDigits <= decimals) {
    if (decimals === 0) return repr;
    return (dot === -1 ? `${repr}.` : repr) + "0".repeat(decimals - fractionDigits);
  }
  // Only a tie (one more digit, and it is 5) can round differently in binary.
  if (fractionDigits !== decimals + 1 || !repr.endsWith("5")) return abs.toFixed(decimals);
  const up = String(BigInt(repr.slice(0, -1).replace(".", "")) + 1n).padStart(decimals + 1, "0");
  return decimals === 0 ? up : `${up.slice(0, -decimals)}.${up.slice(-decimals)}`;
}

export function formatEnUS(v: number, decimals: number, useGrouping: boolean): string {
  const abs = Math.abs(v);
  const rounded = roundShortestDecimal(abs, decimals);
  if (rounded === null) {
    return v.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping,
    });
  }
  const neg = v < 0 || Object.is(v, -0);
  if (!useGrouping) return neg ? `-${rounded}` : rounded;
  const dot = rounded.indexOf(".");
  const intPart = dot === -1 ? rounded : rounded.slice(0, dot);
  const fracPart = dot === -1 ? "" : rounded.slice(dot);
  let grouped = "";
  for (let i = 0; i < intPart.length; i++) {
    if (i > 0 && (intPart.length - i) % 3 === 0) grouped += ",";
    grouped += intPart[i];
  }
  return (neg ? "-" : "") + grouped + fracPart;
}

/**
 * `toLocaleString("en-US", { minimumFractionDigits: 0,
 * maximumFractionDigits: maxDecimals, useGrouping })` — the variable-
 * precision form (trailing fraction zeros trimmed).
 */
export function formatEnUSMaxDecimals(
  v: number,
  maxDecimals: number,
  useGrouping: boolean,
): string {
  const fixed = formatEnUS(v, maxDecimals, useGrouping);
  const dot = fixed.indexOf(".");
  if (dot === -1) return fixed;
  let end = fixed.length;
  while (end > dot + 1 && fixed.codePointAt(end - 1) === 48) end--;
  return end === dot + 1 ? fixed.slice(0, dot) : fixed.slice(0, end);
}
