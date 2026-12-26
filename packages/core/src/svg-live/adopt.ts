/// <reference lib="dom" />
/**
 * SSR hydration adoption checks for live SVG plots.
 * Keeps an existing SSR-rendered `<svg class="gg-plot">` when its dimensions,
 * theme, chrome, defs, id scope, panels, and batch marks match the incoming Scene.
 */
import { POINT_SHAPE_NAMES } from "@ggts-sh/spec";
import { groupBatchesByPanel } from "../group-batches-by-panel.js";
import { letterboxGutterRects } from "../letterbox-gutters.js";
import { pointShapeGeometry } from "../mark-style.js";
import { px } from "../render-svg-format.js";
import { paintsGlyphBoxes, type PaintRenderMode } from "../render-svg-marks.js";
import { collectPaintResources } from "../render-svg-scene.js";
import { STRIP_BAND, type GeometryBatch, type PointsBatch, type Scene } from "../scene.js";
import { sceneHeadingGeometry } from "../scene-heading.js";
import { themeVar } from "../theme.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function batchKindClass(batch: GeometryBatch): string {
  return batch.kind === "paths" && batch.fills !== undefined ? "areas" : batch.kind;
}

function pointTag(batch: PointsBatch, index: number): string {
  const shape =
    batch.shapeIndexes === undefined ? batch.shape : POINT_SHAPE_NAMES[batch.shapeIndexes[index]!]!;
  const kind = pointShapeGeometry(shape, 0, 0, batch.sizes?.[index] ?? batch.size).kind;
  return kind === "circle" ? "circle" : kind === "rect" ? "rect" : "path";
}

function expectedGlyphElementCount(batch: Extract<GeometryBatch, { kind: "glyphs" }>): number {
  const hasBox = paintsGlyphBoxes(batch);
  let count = 0;
  for (let i = 0; i < batch.texts.length; i++) {
    count++;
    if (hasBox) count++;
    const ax = batch.repelAnchors?.[i * 2];
    const ay = batch.repelAnchors?.[i * 2 + 1];
    if (
      ax !== undefined &&
      ay !== undefined &&
      Math.hypot(batch.positions[i * 2]! - ax, batch.positions[i * 2 + 1]! - ay) > 0.5
    ) {
      count++;
    }
  }
  return count;
}

function matchesPointsTags(group: Element, batch: PointsBatch): boolean {
  const kids = group.children;
  if (kids.length !== batch.rowIndex.length) return false;
  for (let i = 0; i < kids.length; i++) {
    if (kids[i]!.tagName !== pointTag(batch, i)) return false;
  }
  return true;
}

function matchesUniformTag(group: Element, expectedCount: number, tag: string): boolean {
  const kids = group.children;
  if (kids.length !== expectedCount) return false;
  for (let i = 0; i < kids.length; i++) {
    if (kids[i]!.tagName !== tag) return false;
  }
  return true;
}

function nonEmptyPathCount(batch: Extract<GeometryBatch, { kind: "paths" }>): number {
  let count = 0;
  for (let s = 0; s < batch.pathOffsets.length - 1; s++) {
    if (batch.pathOffsets[s + 1]! > batch.pathOffsets[s]!) count++;
  }
  return count;
}

function matchesBatchNode(group: Element, batch: GeometryBatch): boolean {
  if (group.tagName !== "g") return false;
  if (!group.classList.contains(`gg-${batchKindClass(batch)}`)) return false;
  if ((group as SVGElement).dataset["layer"] !== String(batch.layerIndex)) return false;
  switch (batch.kind) {
    case "points":
      return matchesPointsTags(group, batch);
    case "segments":
      return matchesUniformTag(
        group,
        batch.rowIndex.length,
        batch.renderPositions !== undefined && batch.renderPathOffsets !== undefined
          ? "path"
          : "line",
      );
    case "rects":
      return matchesUniformTag(group, batch.rects.length / 4, "rect");
    case "paths":
      return matchesUniformTag(group, nonEmptyPathCount(batch), "path");
    case "glyphs":
      return (
        group.children.length === expectedGlyphElementCount(batch) &&
        group.querySelectorAll(":scope > text").length === batch.texts.length
      );
    default: {
      const exhaustive: never = batch;
      throw new Error(`svg-live: unhandled batch kind ${(exhaustive as GeometryBatch).kind}`);
    }
  }
}

function matchesRootAttrs(svg: Element, scene: Scene): boolean {
  if (svg.getAttribute("width") !== px(scene.width)) return false;
  if (svg.getAttribute("height") !== px(scene.height)) return false;
  if (svg.getAttribute("viewBox") !== `0 0 ${px(scene.width)} ${px(scene.height)}`) return false;
  if (svg.getAttribute("font-family") !== scene.theme.fontFamily) return false;
  if (svg.getAttribute("font-size") !== px(scene.theme.fontSize)) return false;
  if (svg.getAttribute("font-weight") !== String(scene.theme.fontWeight)) return false;
  return (svg as SVGElement).dataset["ggLayout"] === scene.layout;
}

function matchesDefs(
  svg: Element,
  scene: Scene,
  idScope: string,
  paintMode: PaintRenderMode,
): boolean {
  const defs = svg.querySelector(":scope > defs");
  if (defs === null) return false;
  const clipped = scene.panels
    .map((panel, index) => ({ panel, id: `${idScope}gg-clip-${index}` }))
    .filter(({ panel }) => panel.clip !== false);
  const clipNodes = Array.from(defs.children).filter((child) => child.tagName === "clipPath");
  if (clipNodes.length !== clipped.length) return false;
  for (let i = 0; i < clipped.length; i++) {
    const clip = clipNodes[i]!;
    const rect = clip.querySelector(":scope > rect");
    if (clip.id !== clipped[i]!.id || rect === null) return false;
    if (rect.getAttribute("width") !== px(clipped[i]!.panel.width)) return false;
    if (rect.getAttribute("height") !== px(clipped[i]!.panel.height)) return false;
  }
  const paintNodes = Array.from(defs.children).filter((child) => child.tagName !== "clipPath");
  const { paints, glows } = collectPaintResources(scene);
  const expectedPaintIds =
    paintMode === "full"
      ? [...paints.map((p) => `${idScope}${p.id}`), ...glows.map((g) => `${idScope}${g.id}`)]
      : [];
  if (paintNodes.length !== expectedPaintIds.length) return false;
  return expectedPaintIds.every((id, i) => paintNodes[i]!.id === id);
}

function matchesHeadline(
  svg: Element,
  cls: string,
  lines: readonly string[],
  active: boolean,
): boolean {
  const el = svg.querySelector(`:scope > text.${cls}`);
  if (!active) return el === null;
  if (el === null) return false;
  if (lines.length === 1) {
    return el.querySelectorAll(":scope > tspan").length === 0 && el.textContent === lines[0];
  }
  const tspans = el.querySelectorAll(":scope > tspan");
  if (tspans.length !== lines.length) return false;
  return lines.every((line, i) => tspans[i]!.textContent === line);
}

function matchesLegends(svg: Element, scene: Scene, idScope: string): boolean {
  const legendNodes = svg.querySelectorAll(":scope > g.gg-legend");
  if (legendNodes.length !== scene.legends.length) return false;
  for (let i = 0; i < scene.legends.length; i++) {
    const legend = scene.legends[i]!;
    const node = legendNodes[i]!;
    if (legend.type === "ramp") {
      const grad = node.querySelector("linearGradient");
      if (grad === null || grad.id !== `${idScope}gg-ramp-${legend.scale}`) return false;
    }
  }
  return true;
}

function matchesChromeSkeleton(svg: Element, scene: Scene, idScope: string): boolean {
  const heading = sceneHeadingGeometry(scene);
  const paper = svg.querySelector(":scope > rect.gg-paper");
  if ((paper !== null) !== (scene.theme.paper !== "none")) return false;
  if (paper !== null && paper.getAttribute("fill") !== themeVar("paper", scene.theme)) return false;
  if (!matchesHeadline(svg, "gg-title", heading.titleLines, scene.title !== "")) return false;
  if (!matchesHeadline(svg, "gg-subtitle", heading.subtitleLines, scene.subtitle !== "")) {
    return false;
  }
  if (!matchesHeadline(svg, "gg-caption", heading.captionLines, scene.caption !== "")) return false;
  const letterboxCount = scene.panels.reduce(
    (sum, p) =>
      sum + (p.allocation === undefined ? 0 : letterboxGutterRects(p.allocation, p).length),
    0,
  );
  if (svg.querySelectorAll(":scope > rect.gg-letterbox").length !== letterboxCount) return false;
  const stripCount = scene.panels.filter(
    (p) => p.strip !== "" && p.showStrip !== false && (p.stripBand ?? STRIP_BAND) > 0,
  ).length;
  if (svg.querySelectorAll(":scope > g.gg-strip").length !== stripCount) return false;
  const axisCount = scene.panels.reduce(
    (sum, p) => sum + (p.axisX === null ? 0 : 1) + (p.axisY === null ? 0 : 1),
    0,
  );
  if (svg.querySelectorAll(":scope > g.gg-axis").length !== axisCount) return false;
  const axisTitleCount =
    scene.panels.length === 0
      ? 0
      : (scene.axes.x.title === "" ? 0 : 1) + (scene.axes.y.title === "" ? 0 : 1);
  if (svg.querySelectorAll(":scope > text.gg-axis-title").length !== axisTitleCount) return false;
  return matchesLegends(svg, scene, idScope);
}

function matchesPanels(svg: Element, scene: Scene): boolean {
  const panelNodes = svg.querySelectorAll(":scope > g.gg-panel");
  if (panelNodes.length !== scene.panels.length) return false;
  const { byPanel } = groupBatchesByPanel(scene.panels.length, scene.batches, false);
  for (let i = 0; i < scene.panels.length; i++) {
    const panel = scene.panels[i]!;
    const group = svg.querySelector(`:scope > g.gg-panel[data-panel="${i}"]`);
    if (group === null) return false;
    if (group.getAttribute("transform") !== `translate(${px(panel.x)},${px(panel.y)})`) {
      return false;
    }
    const bg = group.querySelector(":scope > rect.gg-panel-background");
    if ((bg !== null) !== (scene.theme.panel !== "none")) return false;
    if (bg !== null && bg.getAttribute("fill") !== themeVar("panel", scene.theme)) return false;
    const hasBorder = group.querySelector(":scope > rect.gg-panel-border") !== null;
    if (hasBorder !== scene.theme.showPanelBorder) return false;
    const marks = group.querySelector(":scope > g.gg-marks");
    if (marks === null) return false;
    const batches = byPanel[i]!;
    const batchGroups = marks.querySelectorAll(":scope > g.gg-batch");
    if (batchGroups.length !== batches.length) return false;
    for (let b = 0; b < batches.length; b++) {
      if (!matchesBatchNode(batchGroups[b]!, batches[b]!)) return false;
    }
  }
  return true;
}

/** Return `existing` as an adoptable SVG root when its structure matches `scene`, else `null`. */
export function adoptSvg(
  existing: Element | null,
  scene: Scene,
  idScope: string,
  paintMode: PaintRenderMode,
): SVGSVGElement | null {
  if (existing === null) return null;
  if (existing.namespaceURI !== SVG_NS || existing.tagName !== "svg") return null;
  if (!existing.classList.contains("gg-plot")) return null;
  if (!matchesRootAttrs(existing, scene)) return null;
  if (!matchesDefs(existing, scene, idScope, paintMode)) return null;
  if (!matchesChromeSkeleton(existing, scene, idScope)) return null;
  if (!matchesPanels(existing, scene)) return null;
  return existing as SVGSVGElement;
}
