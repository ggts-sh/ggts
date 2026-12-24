import { LINT_CATALOG } from "./lint-catalog.js";
import type { SpecAdvisory } from "./lint.js";
import type { Aes, CellValue, ChannelName } from "./schema.js";
import { effectiveChannel, type FieldEvidenceMap } from "./validate-data.js";
import { isRecord } from "./validate-structure-layer-shared.js";

interface FacetField {
  field: string;
  levels?: Set<string>;
}

interface PanelRows {
  values: string[];
  rows: number[];
  /** Segment panels only: made for the first point layer, used by all of them. */
  endpoints?: Endpoints;
}

/** Layers over the same columns share one object, so each comparison runs one time. */
interface Coordinates {
  source: FieldEvidenceMap;
  x: readonly CellValue[];
  y: readonly CellValue[];
  /** Null for points. */
  xend: readonly CellValue[] | null;
  yend: readonly CellValue[] | null;
  fields: string[];
  panels: PanelRows[];
}

function coordinateKey(x: CellValue | undefined, y: CellValue | undefined): string | null {
  return typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)
    ? `${x},${y}`
    : null;
}

/** JSON distinguishes valid facet cell types, except signed zero. */
function facetKey(value: unknown): string {
  return Object.is(value, -0) ? "-0" : (JSON.stringify(value) ?? "undefined");
}

function facetFields(
  spec: Record<string, unknown>,
  sources: readonly (FieldEvidenceMap | null)[],
): FacetField[] | null {
  const facet = spec["facet"];
  if (!isRecord(facet)) return [];
  const fields: FacetField[] = [];
  for (const axis of ["wrap", "rows", "cols"]) {
    const ref = facet[axis];
    if (!isRecord(ref) || typeof ref["field"] !== "string") continue;
    fields.push({
      field: ref["field"],
      ...(Array.isArray(ref["levels"]) && {
        levels: new Set(ref["levels"].map(facetKey)),
      }),
    });
  }
  if (fields.length === 0) return fields;
  // Only complete sources discover panels; partial sources broadcast into them.
  const complete = [...new Set(sources)].filter(
    (source): source is FieldEvidenceMap =>
      source !== null && fields.every((field) => source.has(field.field)),
  );
  if (complete.length === 0) return null;
  for (const field of fields) {
    if (field.levels !== undefined) continue;
    field.levels = new Set<string>();
    for (const source of complete) {
      for (const value of source.get(field.field)!.values ?? []) {
        field.levels.add(facetKey(value));
      }
    }
  }
  if (fields.some((field) => field.levels?.size === 0)) return null;
  return fields;
}

/** Missing facet columns broadcast; present columns partition before matching. */
function partition(fields: FieldEvidenceMap, facets: FacetField[], count: number) {
  const present = facets.filter((f) => fields.has(f.field));
  const columns = present.map((f) => fields.get(f.field)!.values);
  const panels = new Map<string, PanelRows>();
  for (let row = 0; row < count; row++) {
    const values = columns.map((column) => facetKey(column?.[row] ?? null));
    if (present.some((f, index) => f.levels !== undefined && !f.levels.has(values[index]!)))
      continue;
    const key = JSON.stringify(values);
    let panel = panels.get(key);
    if (panel === undefined) {
      panel = { values, rows: [] };
      panels.set(key, panel);
    }
    panel.rows.push(row);
  }
  return { fields: present.map((f) => f.field), panels: [...panels.values()] };
}

/** Endpoint keys of one segment panel: a start and an end key for each complete row. */
interface Endpoints {
  keys: string[];
  /** For each row: both axes change between start and end. */
  diagonal: boolean[];
}

function segmentEndpoints(segment: Coordinates, rows: number[]): Endpoints {
  const keys: string[] = [];
  const diagonal: boolean[] = [];
  for (const row of rows) {
    const xend = segment.xend?.[row];
    const yend = segment.yend?.[row];
    const start = coordinateKey(segment.x[row], segment.y[row]);
    const end = coordinateKey(xend, yend);
    if (start === null || end === null) continue;
    keys.push(start, end);
    diagonal.push(segment.x[row] !== xend && segment.y[row] !== yend);
  }
  return { keys, diagonal };
}

function hasNetwork({ keys, diagonal }: Endpoints, nodes: Set<string>): boolean {
  const endpoints = keys.length;
  let missed = 0;
  let hub = false;
  const degree = new Map<string, number>();
  for (let index = 0; index < endpoints; index++) {
    const key = keys[index]!;
    if (!nodes.has(key)) {
      missed++;
      // More than 20% missed: the share of matches cannot reach 80% again.
      if (missed * 5 > endpoints) return false;
      continue;
    }
    if (diagonal[index >> 1] !== true) continue;
    const count = (degree.get(key) ?? 0) + 1;
    degree.set(key, count);
    if (count >= 3) hub = true;
  }
  return hub;
}

function matchesPanels(
  segment: Coordinates,
  point: Coordinates,
  nodePanels: Map<PanelRows, Set<string>>,
): boolean {
  const shared = segment.fields.filter((field) => point.fields.includes(field));
  const segmentIndices = shared.map((field) => segment.fields.indexOf(field));
  const pointIndices = shared.map((field) => point.fields.indexOf(field));
  const byShared = new Map<string, Set<string>[]>();
  for (const panel of point.panels) {
    const sharedKey = JSON.stringify(pointIndices.map((index) => panel.values[index]));
    let groups = byShared.get(sharedKey);
    if (groups === undefined) {
      groups = [];
      byShared.set(sharedKey, groups);
    }
    groups.push(nodePanels.get(panel)!);
  }
  for (const panel of segment.panels) {
    const candidates = byShared.get(
      JSON.stringify(segmentIndices.map((index) => panel.values[index])),
    );
    if (candidates === undefined) continue;
    const endpoints = (panel.endpoints ??= segmentEndpoints(segment, panel.rows));
    if (candidates.some((nodes) => hasNetwork(endpoints, nodes))) return true;
  }
  return false;
}

function continuousAxis(
  axis: "x" | "y",
  scale: unknown,
  layers: unknown[],
  plotAes: Aes | undefined,
  evidence: readonly (FieldEvidenceMap | null)[],
): boolean {
  if (isRecord(scale) && scale["type"] !== undefined) {
    return ["linear", "log", "time", "binned"].some((type) => type === scale["type"]);
  }
  for (let index = 0; index < layers.length; index++) {
    const layer = layers[index];
    if (!isRecord(layer)) continue;
    const aes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
    const mapped = effectiveChannel(plotAes, aes, axis);
    if (mapped === undefined) continue;
    if (
      axis === "x" &&
      (layer["geom"] === "bar" || layer["geom"] === "col") &&
      layer["stat"] !== "bin"
    )
      return false;
    for (const channel of axis === "x" ? (["x", "xend"] as const) : (["y", "yend"] as const)) {
      if (channel !== axis && !["segment", "curve"].includes(String(layer["geom"]))) continue;
      const value = effectiveChannel(plotAes, aes, channel);
      if (
        value !== undefined &&
        "field" in value &&
        evidence[index]?.get(value.field)?.type !== "quantitative"
      )
        return false;
    }
  }
  return true;
}

function layerCoordinates(
  layer: Record<string, unknown>,
  source: FieldEvidenceMap,
  plotAes: Aes | undefined,
  facets: FacetField[],
  known: Coordinates[],
): Coordinates | null {
  if (
    (layer["stat"] !== undefined && layer["stat"] !== "identity") ||
    (layer["position"] !== undefined && layer["position"] !== "identity")
  )
    return null;
  const aes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
  const column = (channel: ChannelName) => {
    const mapped = effectiveChannel(plotAes, aes, channel);
    const info = mapped !== undefined && "field" in mapped ? source.get(mapped.field) : undefined;
    return info?.type === "quantitative" ? info.values : null;
  };
  const x = column("x");
  const y = column("y");
  if (x === null || y === null) return null;
  const segment = layer["geom"] === "segment";
  const xend = segment ? column("xend") : null;
  const yend = segment ? column("yend") : null;
  if (segment && (xend === null || yend === null)) return null;
  const equal = known.find(
    (other) =>
      other.source === source &&
      other.x === x &&
      other.y === y &&
      other.xend === xend &&
      other.yend === yend,
  );
  if (equal !== undefined) return equal;
  const coordinates = { source, x, y, xend, yend, ...partition(source, facets, x.length) };
  known.push(coordinates);
  return coordinates;
}

function indexNodes(points: Iterable<Coordinates>): Map<PanelRows, Set<string>> {
  const nodePanels = new Map<PanelRows, Set<string>>();
  for (const point of points) {
    for (const panel of point.panels) {
      const nodes = new Set<string>();
      for (const row of panel.rows) {
        const key = coordinateKey(point.x[row], point.y[row]);
        if (key !== null) nodes.add(key);
      }
      nodePanels.set(panel, nodes);
    }
  }
  return nodePanels;
}

/** Match raw coordinates only for identity layers on continuous axes. */
export function collectNodeLinkAdvisories(
  spec: Record<string, unknown>,
  evidence: readonly (FieldEvidenceMap | null)[],
  plotEvidence: FieldEvidenceMap | null,
): SpecAdvisory[] {
  const layers = spec["layers"] as unknown[];
  if (
    !layers.some((layer) => isRecord(layer) && layer["geom"] === "segment") ||
    !layers.some((layer) => isRecord(layer) && layer["geom"] === "point")
  )
    return [];
  const plotAes = isRecord(spec["aes"]) ? (spec["aes"] as Aes) : undefined;
  const scales = isRecord(spec["scales"]) ? spec["scales"] : undefined;
  if (
    !continuousAxis("x", scales?.["x"], layers, plotAes, evidence) ||
    !continuousAxis("y", scales?.["y"], layers, plotAes, evidence)
  )
    return [];
  const facets = facetFields(spec, [plotEvidence, ...evidence]);
  if (facets === null) return [];
  const known: Coordinates[] = [];
  const points = new Set<Coordinates>();
  const segments = new Map<number, Coordinates>();
  for (let index = 0; index < layers.length; index++) {
    const layer = layers[index];
    if (!isRecord(layer) || (layer["geom"] !== "point" && layer["geom"] !== "segment")) continue;
    const fields = evidence[index];
    if (fields === null || fields === undefined) continue;
    const coordinates = layerCoordinates(layer, fields, plotAes, facets, known);
    if (coordinates === null) continue;
    if (layer["geom"] === "point") points.add(coordinates);
    else segments.set(index, coordinates);
  }
  const nodePanels = indexNodes(points);
  const networks = new Set(
    [...new Set(segments.values())].filter((segment) =>
      [...points].some((point) => matchesPanels(segment, point, nodePanels)),
    ),
  );
  const advisories: SpecAdvisory[] = [];
  for (const [index, segment] of segments) {
    if (networks.has(segment)) {
      advisories.push({
        code: "node-link-layout",
        path: `/layers/${index}`,
        message: LINT_CATALOG["node-link-layout"].rationale,
      });
    }
  }
  return advisories;
}
