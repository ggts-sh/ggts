/**
 * Layer-major geometry batch construction across facet panels.
 */
import type { NormalizedGeomName } from "@ggts-sh/spec";

import type { PanelCoordProjector } from "../coord-projector.js";
import type { GeometryBatch } from "../scene.js";
import type { PositionScale } from "../scales/train.js";

import { geometryPanelFrame } from "./assemble-geometry-panel-frame.js";
import { requireCoordTransformRuntime } from "./coord-transform-registry.js";
import type { FacetPanelDef } from "./facets-types.js";
import { buildBatch, flipBatchInPlace } from "./geometry.js";
import { getGeomHooks } from "./geometry-registry.js";
import type { PanelPlacement } from "./panel-layout.js";
import type { ResolvedStyleScales } from "./geometry-style.js";
import { requirePolarRuntime } from "./polar-registry.js";
import type { LayerFrame, PipelineWarning, ResolvedColorScale } from "./types.js";

/**
 * Which geoms defer projection so path topology survives to
 * projectGeometryBatch. A path-shaped geom omitted here silently takes the
 * early panel projector and loses its topology, so the table is total over the
 * post-normalize geoms: a new geom is a compile error until someone decides
 * (#1042). `sf` is not a row of its own — see `pathLikeGeom` below.
 */
export const PATH_LIKE_GEOMS: Record<NormalizedGeomName, boolean> = {
  point: false,
  line: true,
  path: true,
  col: false,
  bar: false,
  area: true,
  rule: false,
  text: false,
  label: false,
  smooth: true,
  quantile: true,
  boxplot: false,
  density: true,
  errorbar: false,
  linerange: false,
  pointrange: false,
  crossbar: false,
  rect: false,
  tile: false,
  raster: false,
  ribbon: true,
  segment: false,
  count: false,
  violin: true,
  function: true,
  polygon: true,
  // Closed hex paths: project once in projectPathBatch (not via projected
  // panel scales), same as density_2d_filled / map (#800).
  hex: true,
  bin_2d: false,
  abline: false,
  curve: false,
  contour: true,
  density_2d: true,
  density_2d_filled: true,
  dotplot: false,
  map: true,
  // Overridden per frame — geom_sf points are ordinary PointsBatch marks and
  // must take the early projector; path/polygon sf defer like line/map (#809).
  sf: true,
  sf_text: false,
  sf_label: false,
  blank: false,
  spoke: false,
  rug: false,
  step: true,
  qq: false,
  qq_line: false,
};

/** Whether this frame defers projection. Only `sf` depends on its own data. */
function pathLikeGeom(frame: LayerFrame): boolean {
  const geom = frame.binding.layer.geom;
  if (geom === "sf") return frame.sf?.kind !== "point";
  return PATH_LIKE_GEOMS[geom];
}

type PanelScale = { x: PositionScale; y: PositionScale };

/** Polar panels, and panels without expansion, use remapped scales. */
function scalesForProjector(
  panelScale: PanelScale,
  projector: PanelCoordProjector | undefined,
): PanelScale {
  if (
    projector === undefined ||
    (!projector.joint &&
      projector.expand &&
      projector.thetaLimits === undefined &&
      projector.rLimits === undefined)
  ) {
    return panelScale;
  }
  return requireCoordTransformRuntime().scalesForCoordExpand(panelScale, projector.expand, {
    ...(projector.polarTheta !== undefined && { theta: projector.polarTheta }),
    ...(projector.thetaLimits !== undefined && { thetaLimits: projector.thetaLimits }),
    ...(projector.rLimits !== undefined && { rLimits: projector.rLimits }),
  });
}

/** Run the last step of the geom, if it has one. */
function finishPanelBatches(
  batches: GeometryBatch[],
  frame: LayerFrame,
  { width, height }: PanelPlacement,
  clip: boolean,
  warnings: PipelineWarning[],
): GeometryBatch[] {
  const finish = getGeomHooks(frame.binding.layer.geom)?.finish;
  return finish === undefined ? batches : finish(batches, frame, { width, height, clip }, warnings);
}

function buildPanelGeometryBatches(input: {
  frame: LayerFrame;
  placement: PanelPlacement;
  panelScale: { x: PositionScale; y: PositionScale };
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  styles: ResolvedStyleScales;
  flip: boolean;
  projector: PanelCoordProjector | undefined;
  warnings: PipelineWarning[];
  panelIndex: number;
}): GeometryBatch[] {
  const { frame, placement, panelScale, color, fill, styles, flip, projector, warnings } = input;
  const joint = projector?.joint === true;
  const pathLike = joint || pathLikeGeom(frame);
  const panelScalesForGeom = scalesForProjector(panelScale, projector);
  const built = buildBatch(
    frame,
    {
      ...geometryPanelFrame(placement, panelScalesForGeom, flip, pathLike ? undefined : projector),
      // Joint (polar) panels project afterwards; their unit span is not the clip rect.
      clip: projector === undefined ? true : !projector.joint && projector.clip,
    },
    color,
    fill,
    styles,
    warnings,
  );
  const needsProject =
    projector !== undefined &&
    (projector.x.active || projector.y.active || projector.polar !== undefined);
  const coordRuntime = needsProject ? requireCoordTransformRuntime() : null;
  const tessellationBudget = coordRuntime?.createCoordTessellationBudget(built);
  let panelBatches: GeometryBatch[] = [];
  for (const batch of built) {
    if (flip) flipBatchInPlace(batch, placement.width, placement.height);
    if (coordRuntime !== null && projector !== undefined) {
      coordRuntime.projectGeometryBatch(
        batch,
        projector,
        placement.width,
        placement.height,
        warnings,
        tessellationBudget,
      );
    }
    batch.panelIndex = input.panelIndex;
    panelBatches.push(batch);
  }
  if (projector?.polar !== undefined) {
    panelBatches = requirePolarRuntime().projectPolarGeometryBatches(
      panelBatches,
      projector,
      placement.width,
      placement.height,
      warnings,
      tessellationBudget,
    );
  }
  return finishPanelBatches(panelBatches, frame, placement, projector?.clip ?? true, warnings);
}

export function buildGeometryBatches(input: {
  layerCount: number;
  facetPanels: readonly FacetPanelDef[];
  panelFrames: readonly (readonly LayerFrame[])[];
  placements: readonly PanelPlacement[];
  panelScales: readonly { x: PositionScale; y: PositionScale }[];
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  styles: ResolvedStyleScales;
  flip: boolean;
  coordProjectors: readonly PanelCoordProjector[];
  warnings: PipelineWarning[];
  dodgeOverrides?: ReadonlyMap<LayerFrame, NonNullable<LayerFrame["dodge"]>> | null;
}): GeometryBatch[] {
  const {
    layerCount,
    facetPanels,
    panelFrames,
    placements,
    panelScales,
    color,
    fill,
    styles,
    flip,
    coordProjectors,
    warnings,
    dodgeOverrides,
  } = input;
  const batches: GeometryBatch[] = [];
  for (let index = 0; index < layerCount; index++) {
    for (let p = 0; p < facetPanels.length; p++) {
      const baseFrame = panelFrames[p]?.[index];
      if (baseFrame === undefined) continue;
      const dodge = dodgeOverrides?.get(baseFrame);
      const frame = dodge === undefined ? baseFrame : { ...baseFrame, dodge };
      const placement = placements[p]!;
      const projector = coordProjectors[p];
      const panelBatches = buildPanelGeometryBatches({
        frame,
        placement,
        panelScale: panelScales[p]!,
        color,
        fill,
        styles,
        flip,
        projector,
        warnings,
        panelIndex: p,
      });
      batches.push(...panelBatches);
    }
  }
  return batches;
}
