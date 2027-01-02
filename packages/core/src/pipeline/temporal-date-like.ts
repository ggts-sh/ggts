/**
 * Polyfill-free check for date-like string columns that lean mode keeps
 * discrete until `installTemporal()` runs.
 *
 * Mirrors the period and ordered-date families of `@ggts-sh/spec` without
 * importing `temporal-parse-format.ts` or `temporal-polyfill` into lean builds.
 */
import { isLeapYear } from "@ggts-sh/spec/temporal-core";
import type { TemporalDecision } from "@ggts-sh/spec";

import type { CellValue, ColumnTable } from "../table.js";
import { getTemporalRuntime } from "../temporal-runtime.js";

import type { PositionConversionContext } from "./temporal-position.js";
import type { PreflightOutputs } from "./temporal-preflight-fields.js";
import { temporalPreflightDocs } from "./temporal-preflight-shared.js";
import { PipelineError } from "./types.js";

export interface DateLikeSummary {
  readonly kind: "date" | "datetime";
  readonly ambiguous: boolean;
}

const YEAR_RE = /^\d{4}$/;
const YM_RE = /^(\d{4})[-/.](\d{1,2})$/;
const MY_RE = /^(\d{1,2})[-/.](\d{4})$/;
const YQ_RE = /^\d{4}[-/.]?Q[1-4]$/i;
const DASH_YMD_PREFIX_RE = /^\d{4}-\d{1,2}-\d{1,2}/;
const ORDERED_DATE_RE =
  /^(\d{1,4})([-/.])(\d{1,4})\2(\d{1,4})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

const DATE_ORDERS = ["ymd", "ydm", "mdy", "myd", "dmy", "dym"] as const;
type DateOrder = (typeof DATE_ORDERS)[number];
type TimeShape = "none" | "hm" | "hms";

const MONTH_DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) return 29;
  return MONTH_DAYS[month] ?? 0;
}

function validMonthString(value: string, re: RegExp, monthGroup: 1 | 2): boolean {
  const match = re.exec(value);
  if (match === null) return false;
  const month = Number(match[monthGroup]);
  return month >= 1 && month <= 12;
}

function matchPeriodFamily(strings: readonly string[]): boolean {
  if (strings.every((value) => YEAR_RE.test(value))) return true;
  if (strings.every((value) => validMonthString(value, YM_RE, 2))) return true;
  if (strings.every((value) => validMonthString(value, MY_RE, 1))) return true;
  return strings.every((value) => YQ_RE.test(value));
}

function parseOrderedTokens(value: string): {
  parts: readonly [string, string, string];
  timeShape: TimeShape;
} | null {
  if (value.includes("-") && DASH_YMD_PREFIX_RE.test(value)) return null;
  const match = ORDERED_DATE_RE.exec(value);
  if (match === null) return null;
  const p0 = match[1] ?? "";
  const p1 = match[3] ?? "";
  const p2 = match[4] ?? "";
  if (p0.length !== 4 && p1.length !== 4 && p2.length !== 4) return null;
  const hourStr = match[5];
  const minuteStr = match[6];
  const secondStr = match[7];
  if (hourStr === undefined || minuteStr === undefined) {
    return { parts: [p0, p1, p2], timeShape: "none" };
  }
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (hour > 23 || minute > 59) return null;
  if (secondStr === undefined) return { parts: [p0, p1, p2], timeShape: "hm" };
  if (Number(secondStr) > 59) return null;
  return { parts: [p0, p1, p2], timeShape: "hms" };
}

function matchesOrder(parts: readonly [string, string, string], order: DateOrder): boolean {
  const yearToken = parts[order.indexOf("y")] ?? "";
  const monthToken = parts[order.indexOf("m")] ?? "";
  const dayToken = parts[order.indexOf("d")] ?? "";
  if (yearToken.length !== 4 || monthToken.length > 2 || dayToken.length > 2) return false;
  const year = Number(yearToken);
  const month = Number(monthToken);
  const day = Number(dayToken);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/**
 * Return the inferred kind and ambiguity when every non-null cell is a string
 * matching one temporal period or ordered-date family, or `null` otherwise.
 */
export function classifyDateLikeStrings(raw: readonly CellValue[]): DateLikeSummary | null {
  const strings: string[] = [];
  for (const value of raw) {
    if (value === null || value === undefined) continue;
    if (typeof value !== "string") return null;
    strings.push(value);
  }
  if (strings.length === 0) return null;
  if (matchPeriodFamily(strings)) return { kind: "date", ambiguous: false };

  let timeShape: TimeShape | null = null;
  let matchingOrders: readonly DateOrder[] = DATE_ORDERS;
  for (const value of strings) {
    const parsed = parseOrderedTokens(value);
    if (parsed === null) return null;
    if (timeShape === null) timeShape = parsed.timeShape;
    else if (timeShape !== parsed.timeShape) return null;
    matchingOrders = matchingOrders.filter((order) => matchesOrder(parsed.parts, order));
    if (matchingOrders.length === 0) return null;
  }
  return {
    kind: timeShape === "none" ? "date" : "datetime",
    ambiguous: matchingOrders.length > 1,
  };
}

function recommendedScaleComponent(
  axis: "x" | "y",
  kind: "date" | "datetime" | "time" | null | undefined,
  requestedKind: PositionConversionContext["requestedKind"],
): string {
  const prefix = `Scale${axis.toUpperCase()}`;
  if (requestedKind === "time" || kind === "time") return `<${prefix}Time />`;
  if (requestedKind === "datetime" || kind === "datetime") return `<${prefix}Datetime />`;
  return `<${prefix}Date />`;
}

export function throwRequestedTemporalMissingRuntime(input: {
  table: ColumnTable;
  axis: "x" | "y";
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
}): void {
  const { table, axis, field, conversion, decision } = input;
  if (conversion.parser !== "auto" || getTemporalRuntime() !== null) return;
  const dateLike = classifyDateLikeStrings(table.column(field));
  if (dateLike === null) return;
  const scaleComponent = recommendedScaleComponent(axis, dateLike.kind, conversion.requestedKind);
  const message = `The ${axis} scale requests temporal values, and field "${field}" matches a date format, but the temporal runtime is not loaded. Call installTemporal() or render ${scaleComponent} before rendering.`;
  throw new PipelineError("temporal-parse-failed", `/scales/${axis}/parse`, message, {
    code: "temporal-parse-failed",
    severity: "error",
    path: `/scales/${axis}/parse`,
    problem: `Field "${field}" requires the temporal runtime.`,
    cause: message,
    fixes: [
      { description: `Call installTemporal() before rendering or render ${scaleComponent}.` },
      {
        description: "Keep the field discrete.",
        portable: { scales: { [axis]: { type: "band" } } },
      },
    ],
    evidence: { values: decision.evidence, candidates: decision.candidates },
    documentationUrl: temporalPreflightDocs("temporal-parse-failed"),
  });
}

export function tryReportRuntimeMissing(input: {
  table: ColumnTable;
  axis: "x" | "y";
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  outputs: PreflightOutputs;
}): boolean {
  const { table, axis, field, conversion, decision, outputs } = input;
  if (conversion.parser !== "auto" || getTemporalRuntime() !== null) return false;
  const leanTemporal = decision.status === "temporal";
  const dateLike = leanTemporal ? null : classifyDateLikeStrings(table.column(field));
  if (!leanTemporal && dateLike === null) return false;
  const scaleComponent = recommendedScaleComponent(
    axis,
    leanTemporal ? decision.kind : dateLike?.kind,
    conversion.requestedKind,
  );
  const ambiguous = dateLike?.ambiguous === true;
  const chosen = leanTemporal
    ? `field "${field}" rendered on a lean time scale without calendar tick formatting`
    : ambiguous
      ? `field "${field}" remained discrete because the temporal runtime is not loaded and date order is ambiguous`
      : `field "${field}" remained discrete because the temporal runtime is not loaded`;
  const howToOverride = leanTemporal
    ? `Call installTemporal() or render ${scaleComponent} for calendar-aware ticks and formatting.`
    : ambiguous
      ? `Call installTemporal() and set parse (such as "dmy" or "mdy") on ${scaleComponent} to parse these dates, or use scale${axis.toUpperCase()}Discrete() to keep them categorical.`
      : `Call installTemporal() or render ${scaleComponent} to parse date strings, or use scale${axis.toUpperCase()}Discrete() to keep them categorical.`;
  outputs.advisories.push({
    code: "temporal-runtime-missing",
    path: `scales.${axis}`,
    chosen,
    howToOverride,
  });
  outputs.diagnostics.push({
    code: "temporal-runtime-missing",
    severity: "advisory",
    path: `/scales/${axis}`,
    problem: leanTemporal
      ? `Field "${field}" used lean date parsing without the temporal runtime.`
      : ambiguous
        ? `Field "${field}" matches multiple date orders, and the temporal runtime is not loaded.`
        : `Field "${field}" matches a date format, but the temporal runtime is not loaded.`,
    cause: "The chart did not call installTemporal() or render a date scale component.",
    fixes: [
      {
        description: ambiguous
          ? `Call installTemporal() and set parse on ${scaleComponent}.`
          : `Call installTemporal() before rendering or render ${scaleComponent}.`,
      },
      ...(leanTemporal
        ? []
        : [
            {
              description: "Keep the values as discrete categories.",
              portable: { scales: { [axis]: { type: "band" as const } } },
              typescript: `.scale${axis.toUpperCase()}Discrete()`,
            },
          ]),
    ],
    documentationUrl: temporalPreflightDocs("temporal-runtime-missing"),
  });
  return true;
}
