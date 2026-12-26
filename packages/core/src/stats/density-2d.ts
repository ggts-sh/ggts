/**
 * The density_2d stat (ggplot2's stat_density_2d isolines; #802 v1).
 *
 * Clean-room bivariate product-Gaussian KDE + isolines via contour MS helpers
 * (shared with #801 `stats/contour.ts`). No MASS/R source.
 *
 * Surface computation lives in `density-2d-surface.ts`; this module owns pure
 * contour extraction and the uncached `statDensity2d` composition.
 *
 * Filled v1 (#802 phase 2): closed isoline rings only (open rings dropped).
 * True isobands between consecutive levels deferred.
 * Deferred: contour_var other than density, weights.
 */
import type { CellValue } from "../table.js";

import { contourSegmentsByLevel } from "./contour-cells.js";
import { contourLevels, stitchSegments } from "./contour.js";
import {
  bandwidthNRD,
  computeDensity2dSurfaces,
  productKdeGrid,
  type Density2dSurface,
  type Density2dSurfaceInput,
  type Density2dSurfaces,
  type ProductKdeGridOptions,
  type ProductKdeGridResult,
} from "./density-2d-surface.js";

export {
  bandwidthNRD,
  computeDensity2dSurfaces,
  productKdeGrid,
  type Density2dSurface,
  type Density2dSurfaceInput,
  type Density2dSurfaces,
  type ProductKdeGridOptions,
  type ProductKdeGridResult,
};

interface Density2dParamsInput {
  /** Bandwidth: one number for both axes, or [hx, hy]. */
  h?: number | readonly number[] | undefined;
  adjust?: number | undefined;
  /** Grid resolution per axis (default 100). */
  n?: number | undefined;
  bins?: number | undefined;
  breaks?: readonly number[] | undefined;
  binwidth?: number | undefined;
  /**
   * When true, keep only closed isoline rings for filled bands (density_2d_filled).
   * Open (boundary-touching) rings are dropped.
   */
  filled?: boolean | undefined;
}

export interface Density2dContourOptions {
  carried?: Readonly<Record<string, readonly CellValue[]>> | undefined;
  bins?: number | undefined;
  breaks?: readonly number[] | undefined;
  binwidth?: number | undefined;
  filled?: boolean | undefined;
}

export interface Density2dStatInput {
  x: Float64Array;
  y: Float64Array;
  groups: readonly number[];
  carried?: Readonly<Record<string, readonly CellValue[]>>;
  params?: Density2dParamsInput;
}

export interface Density2dStatResult {
  x: Float64Array;
  y: Float64Array;
  level: Float64Array;
  density: Float64Array;
  groups: number[];
  piece: number[];
  carried: Record<string, CellValue[]>;
  dropped: number;
  droppedGroups: number;
  /** Open rings dropped when params.filled (for warnings). */
  openRingsDropped: number;
}

/** Whether a stitched polyline closes on itself (filled-ring eligibility). */
export function isClosedRing(line: readonly { x: number; y: number }[], eps = 1e-9): boolean {
  if (line.length < 3) return false;
  const a = line.at(0)!;
  const b = line.at(-1)!;
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}

type DensityContourVertex = { x: number; y: number; level: number; piece: number };

function densityContours(
  surface: Density2dSurface,
  allLevels: readonly number[],
  filled: boolean,
): { vertices: DensityContourVertex[]; openRingsDropped: number } {
  const vertices: DensityContourVertex[] = [];
  let openRingsDropped = 0;
  let piece = 0;
  const levels = allLevels.filter((level) => level > surface.zmin && level < surface.zmax);
  for (const { level, segments } of contourSegmentsByLevel(
    surface.gx,
    surface.gy,
    surface.z,
    levels,
  )) {
    for (const line of stitchSegments(segments)) {
      if (filled && !isClosedRing(line)) {
        openRingsDropped++;
        continue;
      }
      const pieceId = piece++;
      for (const point of line) vertices.push({ ...point, level, piece: pieceId });
    }
  }
  return { vertices, openRingsDropped };
}

/** Pure contour extraction over precomputed 2D density surfaces. */
export function extractDensity2dContours(
  surfaces: Density2dSurfaces,
  options: Density2dContourOptions = {},
): Density2dStatResult {
  const carriedNames = Object.keys(options.carried ?? {});
  const outX: number[] = [];
  const outY: number[] = [];
  const outLevel: number[] = [];
  const outDensity: number[] = [];
  const outGroups: number[] = [];
  const outPiece: number[] = [];
  const sampleRows: number[] = [];
  let droppedGroups = 0;
  let openRingsDropped = 0;
  const filled = options.filled === true;
  for (let i = 0; i < surfaces.groupOrder.length; i++) {
    const surface = surfaces.byGroup[i] ?? null;
    const levels = surface === null ? [] : contourLevels(surface.zmin, surface.zmax, options);
    if (surface === null || levels.length === 0 || !(surface.zmax > surface.zmin)) {
      droppedGroups++;
      continue;
    }
    const contours = densityContours(surface, levels, filled);
    openRingsDropped += contours.openRingsDropped;
    const group = surfaces.groupOrder[i]!;
    const sample = surfaces.sampleRows[i]!;
    for (const vertex of contours.vertices) {
      outX.push(vertex.x);
      outY.push(vertex.y);
      outLevel.push(vertex.level);
      outDensity.push(vertex.level);
      outGroups.push(group);
      outPiece.push(vertex.piece);
      sampleRows.push(sample);
    }
  }
  const carried: Record<string, CellValue[]> = {};
  for (const name of carriedNames) {
    const src = options.carried![name]!;
    carried[name] = sampleRows.map((row) => src[row]!);
  }
  return {
    x: Float64Array.from(outX),
    y: Float64Array.from(outY),
    level: Float64Array.from(outLevel),
    density: Float64Array.from(outDensity),
    groups: outGroups,
    piece: outPiece,
    carried,
    dropped: surfaces.dropped,
    droppedGroups,
    openRingsDropped,
  };
}

export function statDensity2d(input: Density2dStatInput): Density2dStatResult {
  const params = input.params ?? {};
  const surfaces = computeDensity2dSurfaces({
    x: input.x,
    y: input.y,
    groups: input.groups,
    h: params.h,
    adjust: params.adjust,
    n: params.n,
  });
  return extractDensity2dContours(surfaces, {
    carried: input.carried,
    bins: params.bins,
    breaks: params.breaks,
    binwidth: params.binwidth,
    filled: params.filled,
  });
}
