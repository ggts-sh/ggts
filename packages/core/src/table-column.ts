/**
 * ColumnTable — the pipeline's columnar data container.
 *
 * Temporal meaning is owned by @ggts-sh/spec's strict parser registry. A
 * ColumnTable caches immutable parsed views by field + parser semantics;
 * subsets gather parent views so filters/facets never reclassify or reparse.
 */
import type { TemporalParserSpec } from "@ggts-sh/spec";

import {
  COLUMN_TRANSFORM_EVENT,
  type ColumnTransformConfig,
  executeColumnTransform,
} from "./scales/transform.js";
import { discretenessOf, nonTemporalFieldType } from "./table-coerce.js";
import { getTemporalRuntime } from "./temporal-runtime.js";
import {
  nominalColumnSemantic,
  parseLiteColumn,
  parseNumericOnlyColumn,
  parsedOptionsKey,
  parsedRequestKey,
} from "./table-parse-lite.js";
import type {
  CellValue,
  Columns,
  Discreteness,
  FieldType,
  ParsedColumnOptions,
  ParsedColumnView,
  Rows,
  TransformedColumnView,
} from "./table-types.js";

function transformConfigKey(config: ColumnTransformConfig): string {
  const limits =
    config.sourceLimits === null ? "none" : `${config.sourceLimits[0]},${config.sourceLimits[1]}`;
  const na = config.naValue === null ? "null" : String(config.naValue);
  return `${config.transform.key}|${limits}|${config.oob}|${na}`;
}

interface ParsedCacheEntry {
  view: ParsedColumnView;
  fieldType: FieldType | null;
}

function buildParsedView(
  raw: readonly CellValue[],
  semantic: Float64Array,
  valid: Uint8Array,
  decision: ParsedColumnView["decision"],
  parserKey: string,
): ParsedColumnView {
  return {
    raw,
    semantic,
    valid,
    parserKey,
    ...(decision.kind !== null && decision.kind !== undefined && { temporalKind: decision.kind }),
    ...(decision.precision !== null &&
      decision.precision !== undefined && { temporalPrecision: decision.precision }),
    decision,
  };
}

function resolveRootParsed(
  raw: readonly CellValue[],
  parser: TemporalParserSpec | "auto",
  options: ParsedColumnOptions,
): ParsedCacheEntry {
  const inferTemporal = options.inferTemporal !== false;
  if (parser === "auto" && !inferTemporal) {
    const numeric = parseNumericOnlyColumn(raw);
    return {
      view: buildParsedView(
        raw,
        numeric.semantic,
        numeric.valid,
        numeric.decision,
        `${numeric.decision.parserKey}|${parsedOptionsKey(options)}`,
      ),
      fieldType: numeric.fieldType,
    };
  }
  const runtime = getTemporalRuntime();
  if (runtime === null) {
    const lean = parseLiteColumn(raw, parser, options);
    return {
      view: buildParsedView(
        raw,
        lean.semantic,
        lean.valid,
        lean.decision,
        `${lean.decision.parserKey}|${parsedOptionsKey(options)}`,
      ),
      fieldType: lean.fieldType,
    };
  }
  const parsed = runtime.parseColumn(raw, parser, options);
  const temporal = parser !== "auto" || parsed.decision.status === "temporal";
  if (temporal) {
    return {
      view: buildParsedView(
        raw,
        parsed.semantic,
        parsed.valid,
        parsed.decision,
        `${parsed.decision.parserKey}|${parsedOptionsKey(options)}`,
      ),
      fieldType: "temporal",
    };
  }
  const nominal = nominalColumnSemantic(raw);
  return {
    view: buildParsedView(
      raw,
      nominal.semantic,
      nominal.valid,
      parsed.decision,
      `${parsed.decision.parserKey}|${parsedOptionsKey(options)}`,
    ),
    fieldType: nominal.fieldType,
  };
}

/** Columns that are built at their first read, because a chart reads few fields of wide data. */
function lazyColumns(
  names: Iterable<string>,
  build: (name: string) => readonly CellValue[],
): Record<string, readonly CellValue[]> {
  const columns: Record<string, readonly CellValue[]> = {};
  for (const name of names) {
    Object.defineProperty(columns, name, {
      enumerable: true,
      configurable: true,
      get() {
        const value = build(name);
        Object.defineProperty(columns, name, { enumerable: true, value });
        return value;
      },
    });
  }
  return columns;
}

export class ColumnTable {
  readonly #columns: Record<string, readonly CellValue[]>;
  readonly #rowCount: number;
  readonly #parsedCache = new Map<string, ParsedCacheEntry>();
  readonly #transformedCache = new Map<string, TransformedColumnView>();
  readonly #typeCache = new Map<string, FieldType>();
  readonly #parent: ColumnTable | null;
  readonly #parentRows: readonly number[] | Uint32Array | null;
  /** The source of a table from {@link fromRows}. */
  readonly #rows: Rows | null;

  private constructor(
    columns: Record<string, readonly CellValue[]>,
    rowCount: number,
    parent: ColumnTable | null = null,
    parentRows: readonly number[] | Uint32Array | null = null,
    rows: Rows | null = null,
  ) {
    this.#columns = columns;
    this.#rowCount = rowCount;
    this.#parent = parent;
    this.#parentRows = parentRows;
    this.#rows = rows;
  }

  /** Build from row objects (missing keys become null). */
  static fromRows(rows: Rows): ColumnTable {
    const names = new Set<string>();
    for (const row of rows) for (const key of Object.keys(row)) names.add(key);
    const columns = lazyColumns(names, (name) => {
      const column = Array.from<CellValue>({ length: rows.length });
      for (let index = 0; index < rows.length; index++) {
        const value = rows[index]![name];
        column[index] = value === undefined ? null : value;
      }
      return column;
    });
    return new ColumnTable(columns, rows.length, null, null, rows);
  }

  /** Build from column arrays (all columns must have equal length). */
  static fromColumns(columns: Columns): ColumnTable {
    const names = Object.keys(columns);
    const rowCount = names.length === 0 ? 0 : columns[names[0]!]!.length;
    for (const name of names) {
      if (columns[name]!.length !== rowCount) {
        throw new Error(
          `ColumnTable: column "${name}" has length ${columns[name]!.length}, expected ${rowCount}`,
        );
      }
    }
    return new ColumnTable({ ...columns }, rowCount);
  }

  get rowCount(): number {
    return this.#rowCount;
  }

  get fields(): string[] {
    return Object.keys(this.#columns);
  }

  has(name: string): boolean {
    return name in this.#columns;
  }

  columns(): Columns {
    return this.#columns;
  }

  /** One row as an object: every field, or only `field`. It builds no column. */
  row(index: number, field?: string): Record<string, CellValue> {
    if (this.#parent !== null) return this.#parent.row(this.#parentRows![index]!, field);
    const source = this.#rows?.[index];
    const cell = (name: string): CellValue =>
      (source === undefined ? this.#columns[name]![index] : source[name]) ?? null;
    if (field === undefined)
      return Object.fromEntries(this.fields.map((name) => [name, cell(name)]));
    // An own check, because `has` also accepts inherited names such as "toString".
    return Object.hasOwn(this.#columns, field) ? { [field]: cell(field) } : {};
  }

  column(name: string): readonly CellValue[] {
    const column = this.#columns[name];
    if (column === undefined) {
      throw new Error(
        `ColumnTable: unknown field "${name}" (available: ${this.fields.join(", ") || "none"})`,
      );
    }
    return column;
  }

  #resolveParsed(
    name: string,
    parser: TemporalParserSpec | "auto",
    options: ParsedColumnOptions,
  ): ParsedCacheEntry {
    const cacheKey = `${name}|${parsedRequestKey(parser, options)}`;
    const cached = this.#parsedCache.get(cacheKey);
    if (cached !== undefined) return cached;

    if (this.#parent !== null && this.#parentRows !== null) {
      const parent = this.#parent.#resolveParsed(name, parser, options);
      const semantic = new Float64Array(this.#parentRows.length);
      const valid = new Uint8Array(this.#parentRows.length);
      for (let index = 0; index < this.#parentRows.length; index++) {
        const sourceIndex = this.#parentRows[index]!;
        semantic[index] = parent.view.semantic[sourceIndex]!;
        valid[index] = parent.view.valid[sourceIndex]!;
      }
      const entry: ParsedCacheEntry = {
        view: buildParsedView(
          this.column(name),
          semantic,
          valid,
          parent.view.decision,
          parent.view.parserKey,
        ),
        fieldType: parent.fieldType,
      };
      this.#parsedCache.set(cacheKey, entry);
      return entry;
    }

    const entry = resolveRootParsed(this.column(name), parser, options);
    this.#parsedCache.set(cacheKey, entry);
    return entry;
  }

  /** Immutable semantic view, cached by parser and conversion options. */
  parsed(
    name: string,
    parser: TemporalParserSpec | "auto" = "auto",
    options: ParsedColumnOptions = {},
  ): ParsedColumnView {
    return this.#resolveParsed(name, parser, options).view;
  }

  /** Cached numeric view; explicit parser semantics are optional. */
  numeric(
    name: string,
    parser: TemporalParserSpec | "auto" = "auto",
    options: ParsedColumnOptions = {},
  ): Float64Array {
    return this.parsed(name, parser, options).semantic;
  }

  /**
   * Immutable transformed (scale-space) view, cached by the parsed request key
   * plus (transform, source limits, OOB, naValue). Identity with no OOB/NA
   * aliases the semantic arrays (no O(rows) copy). Subsets gather the parent's
   * transformed values by source row, so the transform runs once per source key
   * regardless of facet count.
   */
  transformed(
    name: string,
    parser: TemporalParserSpec | "auto",
    options: ParsedColumnOptions,
    config: ColumnTransformConfig,
  ): TransformedColumnView {
    const transformKey = transformConfigKey(config);
    const cacheKey = `${name}|${parsedRequestKey(parser, options)}|${transformKey}`;
    const cached = this.#transformedCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const parsedView = this.parsed(name, parser, options);

    // Fast path: identity with no OOB/NA rewrite aliases the semantic arrays.
    if (
      config.transform.key === "identity" &&
      config.sourceLimits === null &&
      config.naValue === null
    ) {
      const view: TransformedColumnView = {
        raw: parsedView.raw,
        semantic: parsedView.semantic,
        transformed: parsedView.semantic,
        valid: parsedView.valid,
        events: new Uint8Array(parsedView.valid.length),
        parserKey: parsedView.parserKey,
        transformKey,
        censored: 0,
        squished: 0,
        invalidTransform: 0,
      };
      this.#transformedCache.set(cacheKey, view);
      return view;
    }

    if (this.#parent !== null && this.#parentRows !== null) {
      const parent = this.#parent.transformed(name, parser, options, config);
      const length = this.#parentRows.length;
      const transformed = new Float64Array(length);
      const valid = new Uint8Array(length);
      const events = new Uint8Array(length);
      let censored = 0;
      let squished = 0;
      let invalidTransform = 0;
      for (let index = 0; index < length; index++) {
        const sourceIndex = this.#parentRows[index]!;
        transformed[index] = parent.transformed[sourceIndex]!;
        valid[index] = parent.valid[sourceIndex]!;
        const event = parent.events[sourceIndex]!;
        events[index] = event;
        if ((event & COLUMN_TRANSFORM_EVENT.censored) !== 0) censored++;
        if ((event & COLUMN_TRANSFORM_EVENT.squished) !== 0) squished++;
        if ((event & COLUMN_TRANSFORM_EVENT.invalidTransform) !== 0) invalidTransform++;
      }
      const view: TransformedColumnView = {
        raw: parsedView.raw,
        semantic: parsedView.semantic,
        transformed,
        valid,
        events,
        parserKey: parsedView.parserKey,
        transformKey,
        censored,
        squished,
        invalidTransform,
      };
      this.#transformedCache.set(cacheKey, view);
      return view;
    }

    const result = executeColumnTransform(parsedView.semantic, parsedView.valid, config);
    const view: TransformedColumnView = {
      raw: parsedView.raw,
      semantic: parsedView.semantic,
      transformed: result.transformed,
      valid: result.valid,
      events: result.events,
      parserKey: parsedView.parserKey,
      transformKey,
      censored: result.censored,
      squished: result.squished,
      invalidTransform: result.invalidTransform,
    };
    this.#transformedCache.set(cacheKey, view);
    return view;
  }

  /**
   * Row subset (facet/filter partition). Parsed views gather from this table,
   * preserving source decisions and avoiding per-panel parsing.
   */
  subset(rows: readonly number[] | Uint32Array): ColumnTable {
    const columns = lazyColumns(this.fields, (name) => {
      const source = this.#columns[name]!;
      const column = Array.from<CellValue>({ length: rows.length });
      for (let index = 0; index < rows.length; index++) column[index] = source[rows[index]!]!;
      return column;
    });
    return new ColumnTable(columns, rows.length, this, rows);
  }

  /** Inferred or explicitly parsed field type. */
  fieldType(
    name: string,
    parser: TemporalParserSpec | "auto" = "auto",
    options: ParsedColumnOptions = {},
  ): FieldType {
    if (parser !== "auto") return "temporal";
    const cacheKey = `${name}|${parsedRequestKey(parser, options)}`;
    const cached = this.#typeCache.get(cacheKey);
    if (cached !== undefined) return cached;
    if (this.#parent !== null) {
      const inherited = this.#parent.fieldType(name, parser, options);
      this.#typeCache.set(cacheKey, inherited);
      return inherited;
    }
    const { view, fieldType } = this.#resolveParsed(name, parser, options);
    const type =
      fieldType ??
      (view.decision.status === "temporal" ? "temporal" : nonTemporalFieldType(this.column(name)));
    this.#typeCache.set(cacheKey, type);
    return type;
  }

  discreteness(
    name: string,
    parser: TemporalParserSpec | "auto" = "auto",
    options: ParsedColumnOptions = {},
  ): Discreteness {
    return discretenessOf(this.fieldType(name, parser, options));
  }
}
