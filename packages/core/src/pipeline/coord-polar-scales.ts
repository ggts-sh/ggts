/**
 * Polar/radial panel scale remapping and bounding-box aspect ratio.
 * Separated from facet-axis-sharing.ts and finalize-layout-pass.ts so
 * non-polar charts exclude polar code and polar charts do not require facets.
 */
import type { CoordRadialSpec } from "@ggts-sh/spec";

import { buildPolarProjector } from "../coord-polar.js";
import { scalesForCoordExpand } from "../coord-projector.js";
import type { PositionScale } from "../scales/train.js";

import { memoByParts } from "./memo-by-parts.js";

export interface RadialScaleOptions {
  readonly theta?: "x" | "y";
  readonly expand?: boolean;
  readonly thetaLimits?: readonly number[];
  readonly rLimits?: readonly number[];
}

function limitPair(limits: readonly number[] | undefined): readonly [number, number] | undefined {
  return limits !== undefined && limits.length === 2 ? [limits[0]!, limits[1]!] : undefined;
}

/**
 * Remaps radial panel scales with independent per-axis memoization so panels
 * sharing one axis (e.g., coordRadial with free_y) retain that axis's identity.
 */
export function remapRadialPanelScales(
  panelScales: readonly { x: PositionScale; y: PositionScale }[],
  coord: RadialScaleOptions,
): { x: PositionScale; y: PositionScale }[] {
  const expand = coord.expand !== false;
  const thetaAxis: "x" | "y" = coord.theta === "y" ? "y" : "x";
  const rAxis: "x" | "y" = thetaAxis === "x" ? "y" : "x";
  const thetaLimits = limitPair(coord.thetaLimits);
  const rLimits = limitPair(coord.rLimits);
  const remapX = memoByParts<PositionScale>();
  const remapY = memoByParts<PositionScale>();
  const pairOnce = memoByParts<{ x: PositionScale; y: PositionScale }>();
  const xLimits = {
    theta: thetaAxis,
    ...(thetaAxis === "x" && thetaLimits !== undefined && { thetaLimits }),
    ...(rAxis === "x" && rLimits !== undefined && { rLimits }),
  };
  const yLimits = {
    theta: thetaAxis,
    ...(thetaAxis === "y" && thetaLimits !== undefined && { thetaLimits }),
    ...(rAxis === "y" && rLimits !== undefined && { rLimits }),
  };
  return panelScales.map((scales) => {
    const x = remapX([scales.x], () => scalesForCoordExpand(scales, expand, xLimits).x);
    const y = remapY([scales.y], () => scalesForCoordExpand(scales, expand, yLimits).y);
    return pairOnce([x, y], () => ({ x, y }));
  });
}

/** ggplot2 polar panel aspect: diff(bbox.y) / diff(bbox.x). Full circle → 1. */
export function radialPanelAspect(coord: CoordRadialSpec): number {
  const polar = buildPolarProjector({
    ...(coord.theta !== undefined && { theta: coord.theta }),
    ...(coord.start !== undefined && { start: coord.start }),
    ...(coord.end !== undefined && { end: coord.end }),
    ...(coord.innerRadius !== undefined && { innerRadius: coord.innerRadius }),
    ...(coord.reverse !== undefined && { reverse: coord.reverse }),
  });
  const [x0, x1] = polar.bbox.x;
  const [y0, y1] = polar.bbox.y;
  const bx = x1 - x0;
  const by = y1 - y0;
  if (!(bx > 0) || !(by > 0) || !Number.isFinite(bx) || !Number.isFinite(by)) return 1;
  return by / bx;
}
