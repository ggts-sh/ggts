/**
 * Group derivation with ggplot2 parity — graduated from the M0a-5 spike
 * (decision 0005; the R-generated fixtures in tests/fixtures/grouping are the
 * executable spec).
 *
 * Runs after data binding and scale-type inference, per facet panel (one
 * panel in M0c), before stats and positions. Rules (see decision 0005):
 *
 * 1. Explicit `aes.group` wins outright: a field-mapped group groups by that
 *    column's values regardless of discreteness; a constant group yields a
 *    single group.
 * 2. Otherwise the effective group is the interaction of every *discrete*
 *    mapped aesthetic, excluding the non-grouping channels `group` and
 *    `label`. String/boolean constants join the interaction (one level —
 *    they can never split rows).
 * 3. Continuous channels never participate.
 * 4. No discrete aesthetic -> a single implicit group (ggplot2's NO_GROUP,
 *    canonicalized to "all rows in group 0", source: "none").
 * 5. Nulls form their own group level.
 * 6. Group ids are canonicalized by first occurrence in row order (0-based).
 *
 * M0c additions over the spike: channel mappings are the spec's canonical
 * ChannelValue forms — `{ stat }` channels and `null` channels never
 * participate in grouping (grouping is pre-stat by construction; normalize
 * resolves null-unset before the pipeline runs).
 */
import type { ChannelValue } from "@ggts-sh/spec";

import { createCellIds, internKey } from "./stats/cell-ids.js";
import type { CellValue, Columns, Discreteness } from "./table.js";

/** Channel-name -> canonical channel form (a resolved layer aes). */
export type AesMapping = Readonly<Record<string, ChannelValue | undefined>>;

/** Per-field discreteness declarations (field name -> declared type). */
export type DeclaredDiscreteness = Readonly<Record<string, Discreteness>>;
export type ChannelGroupingOverrides = Readonly<
  Record<string, Readonly<{ discreteness: Discreteness; column?: readonly CellValue[] }>>
>;

export interface GroupDerivation {
  /** Canonical group id per row, renumbered by first occurrence (0-based). */
  readonly groups: readonly number[];
  readonly groupCount: number;
  /**
   * How the groups came about:
   * - "explicit": aes.group was mapped and won
   * - "derived":  interaction of discrete aesthetics
   * - "none":     no discrete aesthetic (ggplot2 NO_GROUP; single group 0)
   */
  readonly source: "explicit" | "derived" | "none";
  /** Fields whose interaction produced the groups ([] for constant group / none). */
  readonly groupedBy: readonly string[];
}

/** Channels that never participate in the discrete interaction. */
const NON_GROUPING_CHANNELS: ReadonlySet<string> = new Set([
  "group",
  "label",
  "weight",
  "sample",
  "width",
  "height",
  "xmin",
  "xmax",
  "ymin",
  "ymax",
  // Segment endpoints — plot-level aes may inherit them onto non-segment layers
  // that never consume them; they must not join the discrete interaction.
  "xend",
  "yend",
  // Spoke direction/length — same inheritance risk as xend/yend (#810).
  "angle",
  "radius",
]);

function rowCount(columns: Columns): number {
  const cols = Object.values(columns);
  if (cols.length === 0) return 0;
  const n = cols[0]!.length;
  for (const c of cols) {
    if (c.length !== n) throw new Error("deriveGroups: columns have unequal lengths");
  }
  return n;
}

/** Infer a column's discreteness from its values (declaration handled by caller). */
export function inferDiscreteness(column: readonly CellValue[]): Discreteness {
  for (const v of column) {
    if (typeof v === "string" || typeof v === "boolean") return "discrete";
  }
  return "continuous";
}

function fieldDiscreteness(
  field: string,
  columns: Columns,
  declared: DeclaredDiscreteness,
): Discreteness {
  const d = declared[field];
  if (d !== undefined) return d;
  const column = columns[field];
  if (column === undefined) throw new Error(`deriveGroups: unknown field "${field}"`);
  return inferDiscreteness(column);
}

/** A group id for each row, numbered by first occurrence, and how many ids there are. */
interface GroupIds {
  groups: number[];
  groupCount: number;
}

/** Rows with equal cells share a group. `null` is a level, and dates compare by time. */
function columnGroups(n: number, column: readonly CellValue[]): GroupIds {
  const groups: number[] = [];
  const cellId = createCellIds();
  let groupCount = 0;
  // Long-form series repeat one value for many rows. No cell equals the array.
  let previous: unknown = groups;
  let id = 0;
  for (let i = 0; i < n; i++) {
    const cell = column[i]!;
    if (cell !== previous) {
      previous = cell;
      id = cellId(cell === 0 ? 0 : cell); // 0 and -0 are one group.
      groupCount = Math.max(groupCount, id + 1);
    }
    groups.push(id);
  }
  return { groups, groupCount };
}

/** Rows share a group when both of their ids are equal. */
function interaction(a: GroupIds, b: GroupIds): GroupIds {
  const pairs = new Map<number, number>();
  const groups = a.groups.map((id, row) => internKey(pairs, id * b.groupCount + b.groups[row]!));
  return { groups, groupCount: pairs.size };
}

export function deriveGroups(
  columns: Columns,
  aes: AesMapping,
  declaredDiscreteness: DeclaredDiscreteness = {},
  channelOverrides: ChannelGroupingOverrides = {},
): GroupDerivation {
  return deriveRowGroups(rowCount(columns), columns, aes, declaredDiscreteness, channelOverrides);
}

/** `deriveGroups` for `n` rows of equal columns. It reads only the mapped columns. */
export function deriveRowGroups(
  n: number,
  columns: Columns,
  aes: AesMapping,
  declaredDiscreteness: DeclaredDiscreteness = {},
  channelOverrides: ChannelGroupingOverrides = {},
): GroupDerivation {
  // 1. Explicit aes.group override wins.
  const explicit = explicitGroupDerivation(n, columns, aes);
  if (explicit !== null) return explicit;

  // 2. Interaction of discrete mapped aesthetics.
  const { discreteColumns, hasConstant } = collectDiscreteGroupingColumns(
    columns,
    aes,
    declaredDiscreteness,
    channelOverrides,
  );

  if (discreteColumns.length === 0) {
    // 3. No discrete aesthetic -> ggplot2 NO_GROUP (-1): single implicit group.
    return {
      groups: Array.from({ length: n }, () => 0),
      groupCount: n === 0 ? 0 : 1,
      source: hasConstant ? "derived" : "none",
      groupedBy: [],
    };
  }

  const { groups, groupCount } = discreteColumns
    .map(({ column }) => columnGroups(n, column))
    .reduce((all, next) => interaction(all, next));
  return {
    groups,
    groupCount,
    source: "derived",
    groupedBy: discreteColumns.map((c) => c.field),
  };
}

function explicitGroupDerivation(
  n: number,
  columns: Columns,
  aes: AesMapping,
): GroupDerivation | null {
  const groupChannel = aes["group"];
  if (groupChannel === undefined || groupChannel === null || "stat" in groupChannel) {
    return null;
  }
  if ("value" in groupChannel) {
    // Constant group (e.g. ggplot2's aes(group = 1)): a single group.
    return {
      groups: Array.from({ length: n }, () => 0),
      groupCount: n === 0 ? 0 : 1,
      source: "explicit",
      groupedBy: [],
    };
  }
  const column = columns[groupChannel.field];
  if (column === undefined) {
    throw new Error(`deriveGroups: unknown field "${groupChannel.field}" in aes.group`);
  }
  // Group by value regardless of discreteness (matches ggplot2's id()).
  return {
    ...columnGroups(n, column),
    source: "explicit",
    groupedBy: [groupChannel.field],
  };
}

function collectDiscreteGroupingColumns(
  columns: Columns,
  aes: AesMapping,
  declaredDiscreteness: DeclaredDiscreteness,
  channelOverrides: ChannelGroupingOverrides,
): {
  discreteColumns: { field: string; column: readonly CellValue[] }[];
  /** A literal text or boolean is a discrete channel, but it can never split rows apart. */
  hasConstant: boolean;
} {
  const discreteColumns: { field: string; column: readonly CellValue[] }[] = [];
  let hasConstant = false;
  for (const [channel, mapping] of Object.entries(aes)) {
    if (mapping === undefined || mapping === null) continue;
    if (NON_GROUPING_CHANNELS.has(channel)) continue;
    if ("stat" in mapping) continue; // after-stat channels are pre-stat invisible
    if ("value" in mapping) {
      hasConstant ||= typeof mapping.value === "string" || typeof mapping.value === "boolean";
      continue;
    }
    const override = channelOverrides[channel];
    const discreteness =
      override?.discreteness ?? fieldDiscreteness(mapping.field, columns, declaredDiscreteness);
    if (discreteness === "discrete") {
      discreteColumns.push({
        field: mapping.field,
        column: override?.column ?? columns[mapping.field]!,
      });
    }
  }
  return { discreteColumns, hasConstant };
}
