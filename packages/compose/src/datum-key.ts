/**
 * Resolve durable row identity for interaction (selection, legend focus, pin
 * rebind, linked controllers) across framework hosts.
 *
 * Priority:
 * 1. Explicit interaction-surface identity (inspect / select / controller / plot / legacy).
 * 2. Else if plot data exposes a PropertyKey-valued `id` column → `"id"`.
 * 3. Else row-index accessor (hosts pass `rowIndexDatumKey` from
 *    `@ggts-sh/core/interaction` as `indexKey` to preserve the zero-field-read
 *    reference check inside `resolveSemanticKeys`).
 */
import type { AuthoringCellValue } from "@ggts-sh/spec";

export type DatumKey =
  | PropertyKey
  | ((row: Record<string, AuthoringCellValue>, index: number) => PropertyKey);

/**
 * Explicit identity sources. First defined wins in this order.
 */
export type ExplicitDatumKeySources = {
  /** `<Inspect identity=…>` or `inspect={{ identity: … }}`. */
  readonly inspect?: DatumKey | undefined;
  /** `select={{ type, identity: … }}`. */
  readonly select?: DatumKey | undefined;
  /** `createPlotInteraction({ identity })` when bound via `interaction=`. */
  readonly controller?: DatumKey | undefined;
  /** Plot-level `identity` prop (used in React where JSX reserves `key`). */
  readonly plot?: DatumKey | undefined;
  /** Deprecated GGPlot `key` dual-read (prefer interaction-surface identity). */
  readonly legacy?: DatumKey | undefined;
};

export type ResolveDatumKeyInput = {
  /** Already-picked explicit identity. Wins over auto `id` / row-index defaults. */
  readonly explicit?: DatumKey | undefined;
  /** Plot data input (row array, DataRef, or bare columns map). */
  readonly data?: unknown;
  /**
   * Row-index accessor fallback. Hosts pass `rowIndexDatumKey` from
   * `@ggts-sh/core/interaction` so `resolveSemanticKeys` matches by identity.
   */
  readonly indexKey?: DatumKey | undefined;
};

function defaultRowIndexDatumKey(
  _row: Record<string, AuthoringCellValue>,
  index: number,
): PropertyKey {
  return index;
}

/** Pick the first defined identity from explicit host sources. */
export function pickExplicitDatumKey(sources: ExplicitDatumKeySources): DatumKey | undefined {
  return sources.inspect ?? sources.select ?? sources.controller ?? sources.plot ?? sources.legacy;
}

/** Read `identity` from object-form `select` (string shorthand has none). */
export function identityFromSelectInput(
  input?: false | string | { readonly identity?: DatumKey },
): DatumKey | undefined {
  return input !== undefined && input !== false && typeof input === "object"
    ? input.identity
    : undefined;
}

/** Read `identity` from object-form `inspect` (boolean forms have none). */
export function identityFromInspectInput(
  input?: boolean | { readonly identity?: DatumKey },
): DatumKey | undefined {
  return typeof input === "object" ? input.identity : undefined;
}

/**
 * Resolve winning inspect `identity` across plot prop and `<Inspect>` children
 * (last child replaces the prop whole), reporting when a child drops a prop
 * identity without supplying its own.
 */
export function resolveInspectIdentity(input: {
  readonly prop?: boolean | { readonly identity?: DatumKey } | undefined;
  readonly children?: readonly { readonly identity?: DatumKey }[] | undefined;
}): { readonly identity: DatumKey | undefined; readonly droppedPropIdentity: boolean } {
  const propIdentity = identityFromInspectInput(input.prop);
  const children = input.children;
  if (children === undefined || children.length === 0) {
    return { identity: propIdentity, droppedPropIdentity: false };
  }
  const identity = identityFromInspectInput(children.at(-1));
  return { identity, droppedPropIdentity: identity === undefined && propIdentity !== undefined };
}

function isPropertyKeyIdentity(value: unknown): value is PropertyKey {
  return typeof value === "string" || typeof value === "number" || typeof value === "symbol";
}

/**
 * Detect a usable `id` column on plot data (first cell must be PropertyKey).
 * Does not scan every row for uniqueness — invalid/duplicate keys still emit
 * INTERACTION_* key diagnostics at resolve time.
 */
function dataHasIdIdentityColumn(data: unknown): boolean {
  if (typeof data !== "object" || data === null) return false;
  if (Array.isArray(data)) {
    const row: unknown = data[0];
    return (
      typeof row === "object" &&
      row !== null &&
      !Array.isArray(row) &&
      isPropertyKeyIdentity((row as Record<string, unknown>)["id"])
    );
  }
  const record = data as Record<string, unknown>;
  if (Array.isArray(record["values"])) return dataHasIdIdentityColumn(record["values"]);
  const columns =
    record["columns"] !== null &&
    typeof record["columns"] === "object" &&
    !Array.isArray(record["columns"])
      ? (record["columns"] as Record<string, unknown>)
      : record;
  const idColumn = columns["id"];
  return Array.isArray(idColumn) && idColumn.length > 0 && isPropertyKeyIdentity(idColumn[0]);
}

/** Resolve the datum-key strategy used by the plot host. Always defined. */
export function resolveDatumKey(input: ResolveDatumKeyInput): DatumKey {
  if (input.explicit !== undefined) return input.explicit;
  if (dataHasIdIdentityColumn(input.data)) return "id";
  return input.indexKey ?? defaultRowIndexDatumKey;
}
