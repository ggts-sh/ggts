/**
 * Shared temporal decisions for data-aware scale checks.
 * Used by position (x/y), color/fill, and numeric style scale compatibility.
 * Orchestrator: validate-data-checks.ts.
 */
import type { SpecError } from "./errors.js";
import type { TemporalDecision } from "./temporal-column.js";
import type {
  TemporalParseOptions,
  TemporalParserSpec,
  TemporalScaleKind,
} from "./temporal-parse.js";
import {
  isInferredParse,
  parsedColumn,
  type FieldEvidenceEntry,
} from "./validate-data-evidence.js";

/** Channel field use collected during the layer walk (position or color). */
export interface ChannelFieldUse {
  field: string;
  path: string;
}

/**
 * True when a scale's `parse` value is safe to hand to temporalDecisionForField.
 *
 * A schema-invalid parser (e.g. `123`, `true`, `{}`, `[]`) is collected as a
 * schema error, but tier-2 data checks still run, so a malformed value can reach
 * this helper's `canonicalTemporalParserKey` — which does `"epoch" in parser`
 * (throws on a non-object) and reads `parser.format` (throws inside fnv1a on an
 * empty object). Only `undefined`, a string, or a well-formed `{ epoch }` /
 * `{ format }` object is usable; anything else must defer to the schema
 * diagnostic instead of crashing validation.
 */
export function temporalParserUsable(parse: unknown): boolean {
  if (parse === undefined || typeof parse === "string") return true;
  if (typeof parse !== "object" || parse === null || Array.isArray(parse)) return false;
  return (
    typeof (parse as { epoch?: unknown }).epoch === "string" ||
    typeof (parse as { format?: unknown }).format === "string"
  );
}

/** A field's temporal decision for the scale checks. A profile has no values to decide on. */
export function temporalDecisionForField(
  info: FieldEvidenceEntry | undefined,
  parser: TemporalParserSpec | "auto",
  options: TemporalParseOptions,
): TemporalDecision | null {
  if (info === undefined || info.values === null || isInferredParse(info, parser, options))
    return info?.temporal ?? null;
  return parsedColumn(info, info.values, parser, options).decision;
}

export function appendTemporalKindMismatch(
  errors: SpecError[],
  input: {
    axis: "x" | "y";
    path: string;
    field: string;
    expected: TemporalScaleKind | undefined;
    actual: "date" | "datetime" | "time" | null;
  },
): void {
  const { axis, path, field, expected, actual } = input;
  if (expected === undefined || actual === null || actual === expected) return;
  // scale_*_time reduces date/datetime to UTC clock portion (#831); not a mismatch.
  if (expected === "time" && (actual === "date" || actual === "datetime")) return;
  // monthDay takes the month-day off a full date and drops the rest, so a field
  // parsing as date or datetime is exactly what it expects to be given.
  if (expected === "monthDay" && (actual === "date" || actual === "datetime")) return;
  errors.push({
    code: "scale-type-mismatch",
    path,
    message: `scales.${axis}.temporalKind is "${expected}" but field "${field}" parses as ${actual}.`,
    fix: {
      description: `Use temporalKind "${actual}" or choose a parser that produces ${expected} values.`,
    },
  });
}
