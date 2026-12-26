/**
 * Deterministic SVG number, path text, and XML escaping for the pure renderer.
 * Public via @ggts-sh/core: px, escapeXML. Path buffer helpers stay internal.
 */

import { themeVar, type ThemeRole, type ThemeTokens } from "./theme-resolve.js";

/** Integer hundredths above this limit take the generic number format. */
const MAX_HUNDREDTHS = 1e9;

/** Deterministic pixel formatting: 2 decimals, no trailing zeros, no -0. */
export function px(n: number): string {
  const hundredths = Math.round(n * 100);
  if (hundredths >= 0 && hundredths < MAX_HUNDREDTHS) {
    // Integer digits avoid the shortest-decimal search of a float to text.
    const whole = (hundredths / 100) | 0;
    const rest = hundredths - whole * 100;
    if (rest === 0) return `${whole}`;
    if (rest % 10 === 0) return `${whole}.${rest / 10}`;
    return rest < 10 ? `${whole}.0${rest}` : `${whole}.${rest}`;
  }
  const r = hundredths / 100;
  return Object.is(r, -0) ? "0" : String(r);
}

/** One path point needs at most this many bytes: a command and two numbers. */
const POINT_BYTES = 64;
const pathBytes = /* @__PURE__ */ new Uint8Array(16_384);
const decoder = /* @__PURE__ */ new TextDecoder();
let pathLength = 0;
let flushedText = "";

/** Write `n` in the format of {@link px}. */
function writePx(n: number): void {
  let hundredths = Math.round(n * 100);
  if (!(Math.abs(hundredths) < MAX_HUNDREDTHS)) {
    const text = px(n);
    for (let i = 0; i < text.length; i++) pathBytes[pathLength++] = text.codePointAt(i)!;
    return;
  }
  if (hundredths < 0) {
    pathBytes[pathLength++] = 45; // -
    hundredths = -hundredths;
  }
  const whole = (hundredths / 100) | 0;
  let unit = 1;
  while (unit * 10 <= whole) unit *= 10;
  for (; unit >= 1; unit = (unit / 10) | 0) {
    pathBytes[pathLength++] = 48 + (((whole / unit) | 0) % 10);
  }
  const rest = hundredths - whole * 100;
  if (rest === 0) return;
  pathBytes[pathLength++] = 46; // .
  pathBytes[pathLength++] = 48 + ((rest / 10) | 0);
  if (rest % 10 !== 0) pathBytes[pathLength++] = 48 + (rest % 10);
}

function flushPath(): void {
  flushedText += decoder.decode(pathBytes.subarray(0, pathLength));
  pathLength = 0;
}

/** Start a path. An error can leave the points of the path before it. */
export function startPath(): void {
  pathLength = 0;
  flushedText = "";
}

/**
 * Append one path command (its ASCII code) and its point to the path text.
 * Bytes in a shared buffer cost much less than a string for each number.
 */
export function writePoint(command: number, x: number, y: number): void {
  if (pathLength > pathBytes.length - POINT_BYTES) flushPath();
  pathBytes[pathLength++] = command;
  writePx(x);
  pathBytes[pathLength++] = 32;
  writePx(y);
}

/** The text of the path since {@link startPath}. */
export function pathText(): string {
  flushPath();
  return flushedText;
}

/**
 * Document-scoped id namespace for one rendered SVG (#1902): `""` or
 * `<prefix>-`, where `prefix` keeps only `[A-Za-z0-9_-]`.
 *
 * `url(#id)` and `href="#id"` resolve against the whole document, so two
 * renders inlined in one page share every unprefixed id. Callers that emit an
 * id or a reference to one pass the scope from their `idPrefix` option; the
 * empty default keeps single-plot output byte-identical.
 */
export function svgIdScope(prefix: string | undefined): string {
  const safe = (prefix ?? "").replaceAll(/[^a-zA-Z0-9_-]/g, "_");
  return safe === "" ? "" : `${safe}-`;
}

/**
 * Escape text or an attribute value. The pipeline accepts specs that nobody validated, so a value
 * with an enum or number type can still be any text.
 */
export function escapeXML(s: string | number): string {
  const text = String(s);
  // Most values need no change, and each mark has some.
  if (!/[&<>"]/.test(text)) return text;
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** The attribute value of a theme role. */
export function themeAttr(role: ThemeRole, tokens: ThemeTokens): string {
  return escapeXML(themeVar(role, tokens));
}

/** Reverses {@link escapeXML}. */
export function unescapeXML(s: string): string {
  return s
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}
