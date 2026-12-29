/**
 * Tier-1 schema shape walk: discriminator-aware layer branches + plot shell.
 *
 * Uses the compiled `$defs` validator table (`generated/plot-spec-validator.ts`)
 * and `collectCompactErrors()` so `validate()` never loads runtime TypeBox
 * schemas (`schema.ts` / `typebox/schema`).
 *
 * Shared geom branch lookup (`GEOM_BRANCHES`) is also used by validate() to
 * recognise known geoms for the tier-2 structural gate.
 *
 * Orchestrator: validate.ts. Error mapping: validate-map-errors.ts.
 */
import type { SpecError } from "./errors.js";
import {
  Check as plotSpecSchemaCheck,
  CheckNode,
  GEOM_NODE_IDS,
  ROOT_ID,
} from "./generated/plot-spec-validator.js";
import { collectCompactErrors } from "./validate-compact-errors.js";
import { DEFAULT_VALIDATE_LIMITS } from "./validate-data.js";
import { mapValueErrors, unknownGeomError } from "./validate-map-errors.js";

/** Known geom → compiled branch node id for tier-1 walks and tier-2 eligibility. */
export const GEOM_BRANCHES: Readonly<Record<string, number>> = GEOM_NODE_IDS;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** True when the compiled check accepts this inline data in a plot. */
function acceptsData(part: { data: unknown } | { datasets: Record<string, unknown> }): boolean {
  return plotSpecSchemaCheck({ ...part, layers: [{ geom: "point" }] });
}

/**
 * Clone an object preserving prototype, non-enumerable own keys, and own
 * `__proto__` data properties without invoking prototype setters, while
 * omitting valid `data`/`datasets` (and optionally overriding `layers`).
 */
function cloneWithoutValidData(
  node: Record<string, unknown>,
  overrideLayers?: unknown,
): Record<string, unknown> {
  const { data, datasets } = node;
  const proto: unknown = Object.getPrototypeOf(node);
  const descriptors = Object.getOwnPropertyDescriptors(node);
  if (isRecord(data) && acceptsData({ data })) {
    delete descriptors["data"];
  }
  if (isRecord(datasets)) {
    const filtered = Object.fromEntries(
      Object.entries(datasets).filter(([name, set]) => !acceptsData({ datasets: { [name]: set } })),
    );
    descriptors["datasets"] = {
      value: filtered,
      writable: true,
      enumerable: true,
      configurable: true,
    };
  }
  if (overrideLayers !== undefined) {
    descriptors["layers"] = {
      value: overrideLayers,
      writable: true,
      enumerable: true,
      configurable: true,
    };
  }
  return Object.create(proto as object | null, descriptors) as Record<string, unknown>;
}

/** One layer's tier-1 shape errors plus whether its geom branch was clean. */
type LayerShapeResult = {
  errors: SpecError[];
  /** True when the layer passed its compiled geom branch check. */
  branchOk: boolean;
};

/** Discriminator-aware layer walk — one layer's tier-1 shape errors. */
function mapLayerShapeErrors(
  layer: unknown,
  layerPath: string,
  rawErrorCap: number,
): LayerShapeResult {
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
  // "constructor" would pass this guard and read Object.prototype.
  if (typeof geom !== "string" || !Object.hasOwn(GEOM_BRANCHES, geom)) {
    return { branchOk: false, errors: [unknownGeomError(geom, layerPath)] };
  }
  const branchId = GEOM_BRANCHES[geom]!;
  if (CheckNode(branchId, layer)) {
    return { branchOk: true, errors: [] };
  }
  const raw = collectCompactErrors(branchId, cloneWithoutValidData(layer), rawErrorCap);
  return {
    branchOk: false,
    errors: mapValueErrors(raw, {
      value: layer,
      pathPrefix: layerPath,
    }),
  };
}

/** Result of the tier-1 shape walk for one invalid plot. */
export type SchemaShapeResult = {
  errors: SpecError[];
  /**
   * Layer indices whose geom-branch check passed. Used by validate() so the
   * tier-2 structural gate skips malformed layers.
   */
  branchOkLayerIndices: ReadonlySet<number>;
};

/**
 * Tier-1 schema walk: layer branch walk + plot-level shell so layer noise is
 * not double-reported.
 */
export function collectSchemaShapeErrors(
  input: Record<string, unknown>,
  maxDiagnostics = DEFAULT_VALIDATE_LIMITS.maxDiagnostics,
): SchemaShapeResult {
  // Allow headroom above maxDiagnostics for union branch fan-out before
  // mapValueErrors groups per instancePath.
  const rawErrorCap = Math.max(maxDiagnostics * 8, 256);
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
      const layerResult = mapLayerShapeErrors(layers[i], `/layers/${i}`, rawErrorCap);
      if (layerResult.branchOk) branchOkLayerIndices.add(i);
      errors.push(...layerResult.errors);
    }
  }

  // Plot-level walk with a known-valid layer shell so layer noise is not
  // re-reported alongside the branch-selected layer walk above.
  const shell = cloneWithoutValidData(input, [{ geom: "point" }]);
  errors.push(
    ...mapValueErrors(collectCompactErrors(ROOT_ID, shell, rawErrorCap), {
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
