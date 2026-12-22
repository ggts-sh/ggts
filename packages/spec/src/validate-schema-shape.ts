/**
 * Tier-1 schema shape walk: discriminator-aware layer branches + plot shell.
 *
 * Shared geom branch lookup (`GEOM_BRANCHES`) is also used by validate() to
 * recognise known geoms for the tier-2 structural gate. Branch validity for
 * that gate comes from the compiled plot check (valid path) or from this
 * walk's per-layer `Value.Errors` result (invalid path) — not a second
 * interpreted `Value.Check` per layer (#1279).
 *
 * Orchestrator: validate.ts. Error mapping: validate-map-errors.ts.
 */
import { Value } from "typebox/value";

import type { SpecError } from "./errors.js";
import { Check as plotSpecSchemaCheck } from "./generated/plot-spec-validator.js";
import {
  AreaLayerSchema,
  BarLayerSchema,
  BoxplotLayerSchema,
  ColLayerSchema,
  DensityLayerSchema,
  Density2dLayerSchema,
  Density2dFilledLayerSchema,
  DotplotLayerSchema,
  ErrorbarLayerSchema,
  LinerangeLayerSchema,
  PointrangeLayerSchema,
  CrossbarLayerSchema,
  HistogramLayerSchema,
  FreqpolyLayerSchema,
  HlineLayerSchema,
  JitterLayerSchema,
  LineLayerSchema,
  PathLayerSchema,
  PlotSpecSchema,
  PointLayerSchema,
  RasterLayerSchema,
  HexLayerSchema,
  RectLayerSchema,
  RibbonLayerSchema,
  SegmentLayerSchema,
  CountLayerSchema,
  ViolinLayerSchema,
  FunctionLayerSchema,
  PolygonLayerSchema,
  AblineLayerSchema,
  CurveLayerSchema,
  MapLayerSchema,
  BlankLayerSchema,
  SfLayerSchema,
  SfTextLayerSchema,
  SfLabelLayerSchema,
  SpokeLayerSchema,
  RugLayerSchema,
  StepLayerSchema,
  QqLayerSchema,
  QqLineLayerSchema,
  RuleLayerSchema,
  QuantileLayerSchema,
  ContourLayerSchema,
  SmoothLayerSchema,
  TextLayerSchema,
  LabelLayerSchema,
  TileLayerSchema,
  Bin2dLayerSchema,
  VlineLayerSchema,
} from "./schema.js";
import { mapValueErrors, unknownGeomError } from "./validate-map-errors.js";

/** Known geom → layer schema for branch-selected tier-1 walks and tier-2 eligibility. */
export const GEOM_BRANCHES = {
  point: PointLayerSchema,
  line: LineLayerSchema,
  path: PathLayerSchema,
  col: ColLayerSchema,
  bar: BarLayerSchema,
  histogram: HistogramLayerSchema,
  freqpoly: FreqpolyLayerSchema,
  area: AreaLayerSchema,
  ribbon: RibbonLayerSchema,
  segment: SegmentLayerSchema,
  count: CountLayerSchema,
  violin: ViolinLayerSchema,
  function: FunctionLayerSchema,
  polygon: PolygonLayerSchema,
  abline: AblineLayerSchema,
  curve: CurveLayerSchema,
  map: MapLayerSchema,
  blank: BlankLayerSchema,
  sf: SfLayerSchema,
  sf_text: SfTextLayerSchema,
  sf_label: SfLabelLayerSchema,

  spoke: SpokeLayerSchema,
  rug: RugLayerSchema,
  step: StepLayerSchema,
  qq: QqLayerSchema,
  qq_line: QqLineLayerSchema,
  rule: RuleLayerSchema,
  hline: HlineLayerSchema,
  vline: VlineLayerSchema,
  jitter: JitterLayerSchema,
  text: TextLayerSchema,
  label: LabelLayerSchema,
  smooth: SmoothLayerSchema,
  quantile: QuantileLayerSchema,
  contour: ContourLayerSchema,
  boxplot: BoxplotLayerSchema,
  density: DensityLayerSchema,
  density_2d: Density2dLayerSchema,
  density_2d_filled: Density2dFilledLayerSchema,
  dotplot: DotplotLayerSchema,
  errorbar: ErrorbarLayerSchema,
  linerange: LinerangeLayerSchema,
  pointrange: PointrangeLayerSchema,
  crossbar: CrossbarLayerSchema,
  rect: RectLayerSchema,
  tile: TileLayerSchema,
  bin_2d: Bin2dLayerSchema,
  raster: RasterLayerSchema,
  hex: HexLayerSchema,
} as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** True when the compiled check accepts this inline data in a plot. */
function acceptsData(part: { data: unknown } | { datasets: Record<string, unknown> }): boolean {
  const check = plotSpecSchemaCheck as (value: unknown) => boolean;
  return check({ ...part, layers: [{ geom: "point" }] });
}

/**
 * Leave out inline data that the compiled check accepts. It has no errors to
 * report, and `Value.Errors` is far slower per cell. A layer's `data` has the
 * same schema as the plot's.
 */
function withoutValidData(node: Record<string, unknown>): Record<string, unknown> {
  const { data, datasets } = node;
  const rest = { ...node };
  if (isRecord(data) && acceptsData({ data })) delete rest["data"];
  if (isRecord(datasets)) {
    rest["datasets"] = Object.fromEntries(
      Object.entries(datasets).filter(([name, set]) => !acceptsData({ datasets: { [name]: set } })),
    );
  }
  return rest;
}

/** One layer's tier-1 shape errors plus whether its geom branch was clean. */
type LayerShapeResult = {
  errors: SpecError[];
  /** True when `Value.Errors(branch, layer)` was empty (branch-valid). */
  branchOk: boolean;
};

/** Discriminator-aware layer walk — one layer's tier-1 shape errors. */
function mapLayerShapeErrors(layer: unknown, layerPath: string): LayerShapeResult {
  if (!isRecord(layer)) {
    return {
      branchOk: false,
      errors: [
        {
          code: "invalid-layer",
          path: layerPath,
          message: `Each layer must be an object with a "geom" (got ${typeof layer}).`,
          fix: { description: "Replace with a layer object.", example: { geom: "point" } },
        },
      ],
    };
  }
  const geom = layer["geom"];
  // Own-key check: `in` walks the prototype chain, so a geom named
  // "constructor" would pass this guard and hand Value.Errors a function
  // instead of a schema — reporting invalid-type rather than the did-you-mean.
  if (typeof geom !== "string" || !Object.hasOwn(GEOM_BRANCHES, geom)) {
    return { branchOk: false, errors: [unknownGeomError(geom, layerPath)] };
  }
  const branch = GEOM_BRANCHES[geom as keyof typeof GEOM_BRANCHES];
  // `$defs` as the context resolves each `$ref` by name. Without it, TypeBox
  // searches the whole schema for every reference, so once per data cell.
  const raw = Value.Errors(branch.$defs, branch, withoutValidData(layer));
  return {
    branchOk: raw.length === 0,
    errors: mapValueErrors(raw, {
      schema: branch,
      value: layer,
      pathPrefix: layerPath,
    }),
  };
}

/** Result of the tier-1 shape walk for one invalid plot. */
export type SchemaShapeResult = {
  errors: SpecError[];
  /**
   * Layer indices whose geom-branch `Value.Errors` walk was empty. Used by
   * validate() so the tier-2 structural gate does not re-run interpreted
   * `Value.Check` on the same layers.
   */
  branchOkLayerIndices: ReadonlySet<number>;
};

/**
 * Tier-1 schema walk (caller must set TypeBox Settings for the process).
 * Layer branch walk + plot-level shell so layer noise is not double-reported.
 */
export function collectSchemaShapeErrors(input: Record<string, unknown>): SchemaShapeResult {
  const errors: SpecError[] = [];
  const branchOkLayerIndices = new Set<number>();
  const layers = input["layers"];
  if (!Array.isArray(layers)) {
    errors.push({
      code: "missing-layers",
      path: "/layers",
      message: `"layers" must be an array of layer objects (got ${layers === undefined ? "nothing" : typeof layers}).`,
      fix: {
        description: "Add a layers array with at least one layer.",
        example: [{ geom: "point" }],
      },
    });
  } else if (layers.length === 0) {
    errors.push({
      code: "empty-layers",
      path: "/layers",
      message: '"layers" must contain at least one layer.',
      fix: { description: "Add a layer.", example: [{ geom: "point" }] },
    });
  } else {
    for (let i = 0; i < layers.length; i++) {
      const layerResult = mapLayerShapeErrors(layers[i], `/layers/${i}`);
      if (layerResult.branchOk) branchOkLayerIndices.add(i);
      errors.push(...layerResult.errors);
    }
  }

  // Plot-level walk with a known-valid layer shell so layer noise is not
  // re-reported alongside the branch-selected layer walk above.
  const shell = { ...withoutValidData(input), layers: [{ geom: "point" }] };
  errors.push(
    ...mapValueErrors(Value.Errors(PlotSpecSchema.$defs, PlotSpecSchema, shell), {
      schema: PlotSpecSchema,
      value: shell,
      pathPrefix: "",
    }),
  );

  if (errors.length === 0) {
    // Compiled plot Check failed but neither walk produced a mapped error.
    errors.push({
      code: "invalid-type",
      path: "",
      message: "The spec does not match the schema.",
    });
  }
  return { errors, branchOkLayerIndices };
}
