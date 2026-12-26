/**
 * Field-evidence construction for tier-2 validation and lint.
 *
 * `resolveLayerFieldEvidence` builds plot + per-layer maps in one pass
 * (pivot + type inference, under input limits). validate() runs that once and
 * shares the result with dataChecks and lintSpec so large inline data is not
 * scanned twice.
 */
import type { SpecError } from "./errors.js";
import type { Aes, CellValue, ChannelName } from "./schema.js";
import {
  inferTemporalEvidence,
  parseTemporalColumn,
  type ParsedTemporalColumn,
  type TemporalDecision,
} from "./temporal-column.js";
import { timezoneValidationFailure } from "./temporal-parse-core.js";
import {
  canonicalTemporalParserKey,
  type TemporalParseOptions,
  type TemporalParserSpec,
} from "./temporal-parse.js";
import type { ProfileFieldType, ValidateLimits, ValidateOptions } from "./validate-data.js";

// ---------------------------------------------------------------------------
// Field evidence types
// ---------------------------------------------------------------------------

/**
 * One field's type evidence for tier-2 checks and lint. Built once per
 * validate() when both dataChecks and lintSpec run, so large inline data is
 * not pivoted/type-scanned twice.
 */
export interface FieldEvidenceEntry {
  type: ProfileFieldType | null;
  /** True when the column exists but has only null values (inline data only). */
  allNull: boolean;
  /** Raw column values (inline data only; null for profile-backed fields). */
  values: readonly CellValue[] | null;
  /** Shared value-driven temporal decision (inline data only). */
  temporal: TemporalDecision | null;
  /** Parsed cells behind a "temporal" decision (auto parser, default options). Read-only. */
  parsed?: ParsedTemporalColumn | undefined;
  /**
   * The field's values parsed with this parser and options, cached on this
   * entry for the pass (returns null for profile-backed entries with no values).
   */
  parse(
    parser: TemporalParserSpec | "auto",
    options?: TemporalParseOptions,
  ): ParsedTemporalColumn | null;
  /** Temporal decision for this field, cached on this entry for the pass. */
  decision(
    parser: TemporalParserSpec | "auto",
    options?: TemporalParseOptions,
  ): TemporalDecision | null;
}

/** Tells whether `temporal` and `parsed` are what this parser gives with these options. */
function isInferredParse(
  { temporal }: FieldEvidenceEntry,
  parser: TemporalParserSpec | "auto",
  options: TemporalParseOptions,
): boolean {
  if (temporal === null) return false;
  const isTemporal = temporal.status === "temporal";
  // A date without a time is the same in each time zone, but an unknown zone is an error.
  const isDate =
    isTemporal && temporal.kind === "date" && timezoneValidationFailure(options.timezone) === null;
  return (
    (isDate || (options.timezone === undefined && options.disambiguation === undefined)) &&
    (parser === "auto" || (isTemporal && temporal.parser === parser))
  );
}

function parseCacheKey(parser: TemporalParserSpec | "auto", options: TemporalParseOptions): string {
  const parserKey = parser === "auto" ? "auto" : canonicalTemporalParserKey(parser);
  const timezone = options.timezone === undefined ? "u" : `s:${options.timezone}`;
  const disambiguation = options.disambiguation === undefined ? "u" : `s:${options.disambiguation}`;
  return `${parserKey}\0${timezone}\0${disambiguation}`;
}

function createInlineEvidenceEntry(values: readonly CellValue[]): FieldEvidenceEntry {
  // Only at the first read, because a table can have many columns that no channel uses.
  let inferred: ReturnType<typeof inferProfileType> | undefined;
  let parsedCache: Map<string, ParsedTemporalColumn> | undefined;
  const infer = () => (inferred ??= inferProfileType(values));
  const entry: FieldEvidenceEntry = {
    get type() {
      return infer().type;
    },
    get allNull() {
      return values.length > 0 && infer().type === null;
    },
    values,
    get temporal() {
      return infer().temporal;
    },
    get parsed() {
      return infer().parsed;
    },
    parse(parser, options = {}) {
      if (entry.parsed !== undefined && isInferredParse(entry, parser, options)) {
        return entry.parsed;
      }
      const key = parseCacheKey(parser, options);
      parsedCache ??= new Map<string, ParsedTemporalColumn>();
      let parsed = parsedCache.get(key);
      if (parsed === undefined) {
        parsed = parseTemporalColumn(values, parser, options);
        parsedCache.set(key, parsed);
      }
      return parsed;
    },
    decision(parser, options = {}) {
      if (isInferredParse(entry, parser, options)) return entry.temporal;
      return entry.parse(parser, options)?.decision ?? null;
    },
  };
  return entry;
}

function createProfileEvidenceEntry(type: ProfileFieldType): FieldEvidenceEntry {
  return {
    type,
    allNull: false,
    values: null,
    temporal: null,
    parse: () => null,
    decision: () => null,
  };
}

export type FieldEvidenceMap = Map<string, FieldEvidenceEntry>;

/** Plot + per-layer field evidence from one pass over inline tables / profile. */
export type ResolveLayerFieldEvidenceResult =
  /**
   * `layers[i]` may be the same object as `plot` or as another layer's entry
   * when those layers read one dataset. Treat every map as read-only; copy
   * before writing.
   */
  | { status: "ok"; plot: FieldEvidenceMap | null; layers: Array<FieldEvidenceMap | null> }
  | { status: "none" }
  | { status: "errors"; errors: SpecError[] };

// ---------------------------------------------------------------------------
// Channel helper (shared by structure checks, data checks, and lint)
// ---------------------------------------------------------------------------

/**
 * The channel a layer effectively sees (layer wins; null unsets).
 *
 * Canonicalizes authoring sugar: a bare string ("col" as in `aes({ x: "col" })`)
 * becomes `{ field: "col" }`. Callers (structure checks, data checks, lint) run
 * `"field" in mapped` on the result, and lintSpec() receives builder output
 * before normalize(), so returning the primitive would throw a TypeError.
 */
export function effectiveChannel(
  plotAes: Aes | undefined,
  layerAes: Aes | undefined,
  channel: ChannelName,
): Exclude<Aes[ChannelName], null | undefined> | undefined {
  const own = layerAes?.[channel];
  if (own === null) return undefined;
  const chosen = own ?? plotAes?.[channel];
  if (chosen === undefined || chosen === null) return undefined;
  if (typeof chosen === "string") return { field: chosen };
  return chosen;
}

// ---------------------------------------------------------------------------
// Type inference + profile / inline resolution
// ---------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const PROFILE_TYPES: ReadonlySet<string> = new Set([
  "quantitative",
  "temporal",
  "ordinal",
  "nominal",
]);

function inferProfileType(column: readonly CellValue[]): {
  type: ProfileFieldType | null;
  temporal: TemporalDecision;
  parsed?: ParsedTemporalColumn;
} {
  const evidence = inferTemporalEvidence(column);
  const { temporal } = evidence;
  if (temporal.status === "temporal") return { type: "temporal", ...evidence };
  let sawNumber = false;
  let sawValue = false;
  for (const value of column) {
    if (value === null) continue;
    sawValue = true;
    if (typeof value === "boolean" || typeof value === "string") {
      return { type: "nominal", temporal };
    }
    if (typeof value === "number") sawNumber = true;
  }
  return { type: sawNumber ? "quantitative" : sawValue ? "nominal" : null, temporal };
}

function badProfile(message: string): SpecError[] {
  return [
    {
      code: "invalid-data-profile",
      path: "",
      message: `Invalid DataProfile: ${message}`,
      fix: {
        description:
          'Provide { fields: [{ name, type: "quantitative"|"temporal"|"ordinal"|"nominal" }], rowCount? }.',
        example: { fields: [{ name: "displ", type: "quantitative" }], rowCount: 234 },
      },
    },
  ];
}

function formatDiagnosticValue(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return typeof value;
  }
}

function profileErrors(profile: unknown): SpecError[] {
  if (!isRecord(profile)) return badProfile("expected an object.");
  if (!Array.isArray(profile["fields"])) return badProfile('"fields" must be an array.');
  for (const field of profile["fields"] as unknown[]) {
    if (!isRecord(field) || typeof field["name"] !== "string") {
      return badProfile('every field needs a string "name".');
    }
    if (typeof field["type"] !== "string" || !PROFILE_TYPES.has(field["type"])) {
      return badProfile(
        `field "${field["name"]}" has type ${formatDiagnosticValue(field["type"])}; allowed: quantitative, temporal, ordinal, nominal.`,
      );
    }
  }
  if (profile["rowCount"] !== undefined && typeof profile["rowCount"] !== "number") {
    return badProfile('"rowCount" must be a number when present.');
  }
  return [];
}

type Columns = Record<string, readonly CellValue[]>;

/** The byte limit reads this many cells of each column. */
const SAMPLE_ROWS = 100;

/**
 * Rows as columns, with null for a missing cell. Sparse rows can have as many fields as
 * rows. Past `maxBytes` only the cells that the limit check reads are kept: the first
 * column for the row count, and a sample of the others.
 */
function columnsFromRows(rows: readonly unknown[], maxBytes: number): Columns {
  // No prototype: a field can have a name such as "constructor".
  const columns = Object.create(null) as Record<string, CellValue[]>;
  let cells = 0;
  for (const [index, row] of rows.entries()) {
    if (!isRecord(row)) continue;
    for (const key of Object.keys(row)) {
      let column = columns[key];
      if (column === undefined) {
        // A cell takes at least 2 bytes of JSON.
        const isSample = cells > 0 && 2 * (cells + rows.length) > maxBytes;
        cells += rows.length;
        const length = isSample ? Math.min(SAMPLE_ROWS, rows.length) : rows.length;
        column = Array.from<CellValue>({ length }).fill(null);
        columns[key] = column;
      }
      if (index < column.length) column[index] = (row[key] ?? null) as CellValue;
    }
  }
  return columns;
}

/**
 * Resolve inline columns from a data ref against optional named datasets.
 * Named refs that are not present in datasets return null (runtime-only data).
 * `resolved` keeps the columns of each name and each inline table, because layers can share them.
 */
function columnsFromDataRef(
  data: unknown,
  datasets: unknown,
  maxBytes: number,
  resolved: Map<unknown, Columns>,
): Columns | null {
  const name = isRecord(data) && typeof data["name"] === "string" ? data["name"] : undefined;
  const named = name === undefined ? undefined : resolved.get(name);
  if (named !== undefined) return named;
  const ref = name === undefined ? data : isRecord(datasets) ? datasets[name] : undefined;
  if (!isRecord(ref)) return null;
  const key = name ?? ref["values"] ?? ref["columns"];
  const inline = resolved.get(key);
  if (inline !== undefined) return inline;
  let columns: Columns;
  if (Array.isArray(ref["values"])) columns = columnsFromRows(ref["values"], maxBytes);
  else if (isRecord(ref["columns"])) columns = ref["columns"] as Columns;
  else return null;
  resolved.set(key, columns);
  return columns;
}

function evidenceFromColumns(columns: Columns): FieldEvidenceMap {
  const fields: FieldEvidenceMap = new Map();
  for (const name of Object.keys(columns)) {
    fields.set(name, createInlineEvidenceEntry(columns[name]!));
  }
  return fields;
}

/**
 * Per-layer field evidence (#589). Each layer inherits plot-level evidence
 * unless it supplies its own inline/named-inline data.
 * Layers with only unresolved named (runtime) data get `null` (skip type checks).
 */
export function resolveLayerFieldEvidence(
  spec: Record<string, unknown>,
  options: ValidateOptions,
  limits: ValidateLimits,
): ResolveLayerFieldEvidenceResult {
  if (options.profile !== undefined) {
    return evidenceFromProfile(options.profile, spec);
  }

  const resolved = new Map<unknown, Columns>();
  const resolve = (data: unknown) =>
    columnsFromDataRef(data, spec["datasets"], limits.maxBytes, resolved);
  const plotColumns = resolve(spec["data"]);
  let totalRows = 0;
  let totalBytes = 0;
  const countedNames = new Set<string>();
  const bytesByTable = new Map<Columns, number>();
  // A table that has a name counts toward the limits one time, and inline data for each use.
  const countTable = (data: unknown, columns: Columns) => {
    const name = isRecord(data) ? data["name"] : undefined;
    if (typeof name === "string") {
      if (countedNames.has(name)) return;
      countedNames.add(name);
    }
    const names = Object.keys(columns);
    const rowCount = names.length === 0 ? 0 : (columns[names[0]!]?.length ?? 0);
    const bytes = bytesByTable.get(columns) ?? estimateBytes(columns, rowCount);
    bytesByTable.set(columns, bytes);
    totalRows += rowCount;
    totalBytes += bytes;
  };
  if (plotColumns !== null) countTable(spec["data"], plotColumns);

  // The copy gives an empty slot of the list an entry, so each layer index has its evidence.
  const layers = Array.isArray(spec["layers"]) ? [...(spec["layers"] as unknown[])] : [];
  const layerColumns = layers.map((layer) => {
    if (!isRecord(layer) || layer["data"] === undefined) return null;
    const columns = resolve(layer["data"]);
    if (columns === null) return "runtime";
    countTable(layer["data"], columns);
    return columns;
  });

  if (plotColumns === null && layerColumns.every((c) => c === null || c === "runtime")) {
    return { status: "none" };
  }

  if (totalRows > limits.maxRows) {
    return {
      status: "errors",
      errors: [
        {
          code: "validation-limit",
          path: "/data",
          message: `Inline data has ${totalRows} rows across plot/layers, more than the documented maxRows limit (${limits.maxRows}); data-aware checks skipped. Validate with a DataProfile instead.`,
        },
      ],
    };
  }
  if (totalBytes > limits.maxBytes) {
    return {
      status: "errors",
      errors: [
        {
          code: "validation-limit",
          path: "/data",
          message: `Inline data exceeds the documented maxBytes limit (${limits.maxBytes} bytes, estimated across plot/layers); data-aware checks skipped. Validate with a DataProfile instead.`,
        },
      ],
    };
  }

  // Type inference walks every value of every column, so it runs once per table.
  const evidenceByTable = new Map<Columns, FieldEvidenceMap>();
  const evidenceOf = (columns: Columns) => {
    const evidence = evidenceByTable.get(columns) ?? evidenceFromColumns(columns);
    evidenceByTable.set(columns, evidence);
    return evidence;
  };
  const plot = plotColumns === null ? null : evidenceOf(plotColumns);
  const layerMaps = layerColumns.map((columns) =>
    columns === "runtime" ? null : columns === null ? plot : evidenceOf(columns),
  );
  return { status: "ok", plot, layers: layerMaps };
}

function evidenceFromProfile(
  profile: NonNullable<ValidateOptions["profile"]>,
  spec: Record<string, unknown>,
): ResolveLayerFieldEvidenceResult {
  const bad = profileErrors(profile);
  if (bad.length > 0) return { status: "errors", errors: bad };
  const fields: FieldEvidenceMap = new Map();
  for (const field of profile.fields) {
    fields.set(field.name, createProfileEvidenceEntry(field.type));
  }
  const layers = Array.isArray(spec["layers"]) ? (spec["layers"] as unknown[]) : [];
  return { status: "ok", plot: fields, layers: layers.map(() => fields) };
}

function estimateBytes(columns: Columns, rowCount: number): number {
  // Estimate from a bounded sample so the limit check itself stays cheap.
  const sample = Math.min(rowCount, SAMPLE_ROWS);
  if (sample === 0) return 0;
  let sampleBytes = 0;
  for (const column of Object.values(columns)) {
    try {
      sampleBytes += JSON.stringify(column.slice(0, sample))?.length ?? 0;
    } catch {
      return Number.POSITIVE_INFINITY;
    }
  }
  return Math.round((sampleBytes / sample) * rowCount);
}
