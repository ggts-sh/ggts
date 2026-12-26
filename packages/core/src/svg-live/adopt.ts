/// <reference lib="dom" />
/**
 * SSR hydration adoption checks for live SVG plots.
 * Keeps an existing SSR-rendered `<svg class="gg-plot">` when its panel,
 * chrome, defs, and batch skeleton match the incoming Scene.
 */
import { groupBatchesByPanel } from "../group-batches-by-panel.js";
import { letterboxGutterRects } from "../letterbox-gutters.js";
import { collectPaintResources } from "../render-svg-scene.js";
import type { PaintRenderMode } from "../render-svg-marks.js";
import type { GeometryBatch, Scene } from "../scene.js";
import { sceneHeadingGeometry } from "../scene-heading.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function batchKindClass(batch: GeometryBatch): string {
  return batch.kind === "paths" && batch.fills !== undefined ? "areas" : batch.kind;
}

function expectedBatchCount(batch: GeometryBatch): number {
  switch (batch.kind) {
    case "points":
    case "segments":
      return batch.rowIndex.length;
    case "rects":
      return batch.rects.length / 4;
    case "paths": {
      let count = 0;
      for (let s = 0; s < batch.pathOffsets.length - 1; s++) {
        if (batch.pathOffsets[s + 1]! > batch.pathOffsets[s]!) count++;
      }
      return count;
    }
    case "glyphs":
      return batch.texts.length;
    default: {
      const exhaustive: never = batch;
      throw new Error(`svg-live: unhandled batch kind ${(exhaustive as GeometryBatch).kind}`);
    }
  }
}

function matchesBatchNode(group: Element, batch: GeometryBatch): boolean {
  if (group.tagName !== "g") return false;
  if (!group.classList.contains(`gg-${batchKindClass(batch)}`)) return false;
  if ((group as SVGElement).dataset["layer"] !== String(batch.layerIndex)) return false;
  const expected = expectedBatchCount(batch);
  if (batch.kind === "glyphs") {
    return group.querySelectorAll(":scope > text").length === expected;
  }
  return group.children.length === expected;
}

function matchesDefs(
  svg: Element,
  scene: Scene,
  idScope: string,
  paintMode: PaintRenderMode,
): boolean {
  const defs = svg.querySelector(":scope > defs");
  if (defs === null) return false;
  const expectedClips = scene.panels
    .map((panel, index) => (panel.clip === false ? null : `${idScope}gg-clip-${index}`))
    .filter((id): id is string => id !== null);
  const clipNodes = Array.from(defs.children).filter((child) => child.tagName === "clipPath");
  if (clipNodes.length !== expectedClips.length) return false;
  for (let i = 0; i < expectedClips.length; i++) {
    if (clipNodes[i]!.id !== expectedClips[i]) return false;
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
  return lines.length === 1
    ? el.querySelectorAll(":scope > tspan").length === 0
    : el.querySelectorAll(":scope > tspan").length === lines.length;
}

function matchesChromeSkeleton(svg: Element, scene: Scene): boolean {
  const heading = sceneHeadingGeometry(scene);
  const paper = svg.querySelector(":scope > rect.gg-paper") !== null;
  if (paper !== (scene.theme.paper !== "none")) return false;
  if (!matchesHeadline(svg, "gg-title", heading.titleLines, scene.title !== "")) return false;
  if (!matchesHeadline(svg, "gg-subtitle", heading.subtitleLines, scene.subtitle !== ""))
    return false;
  if (!matchesHeadline(svg, "gg-caption", heading.captionLines, scene.caption !== "")) return false;
  const letterboxCount = scene.panels.reduce(
    (sum, p) =>
      sum + (p.allocation === undefined ? 0 : letterboxGutterRects(p.allocation, p).length),
    0,
  );
  if (svg.querySelectorAll(":scope > rect.gg-letterbox").length !== letterboxCount) return false;
  const stripCount = scene.panels.filter((p) => p.strip !== "" && p.showStrip !== false).length;
  if (svg.querySelectorAll(":scope > g.gg-strip").length !== stripCount) return false;
  const axisCount = scene.panels.reduce(
    (sum, p) => sum + (p.axisX === null ? 0 : 1) + (p.axisY === null ? 0 : 1),
    0,
  );
  if (svg.querySelectorAll(":scope > g.gg-axis").length !== axisCount) return false;
  const axisTitleCount = (scene.axes.x.title === "" ? 0 : 1) + (scene.axes.y.title === "" ? 0 : 1);
  if (svg.querySelectorAll(":scope > text.gg-axis-title").length !== axisTitleCount) return false;
  return svg.querySelectorAll(":scope > g.gg-legend").length === scene.legends.length;
}

function matchesPanels(svg: Element, scene: Scene): boolean {
  const panelNodes = svg.querySelectorAll(":scope > g.gg-panel");
  if (panelNodes.length !== scene.panels.length) return false;
  const { byPanel } = groupBatchesByPanel(scene.panels.length, scene.batches, false);
  for (let i = 0; i < scene.panels.length; i++) {
    const group = svg.querySelector(`:scope > g.gg-panel[data-panel="${i}"]`);
    if (group === null) return false;
    const hasBg = group.querySelector(":scope > rect.gg-panel-background") !== null;
    if (hasBg !== (scene.theme.panel !== "none")) return false;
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
  if ((existing as SVGElement).dataset["ggLayout"] !== scene.layout) return null;
  if (!matchesDefs(existing, scene, idScope, paintMode)) return null;
  if (!matchesChromeSkeleton(existing, scene)) return null;
  if (!matchesPanels(existing, scene)) return null;
  return existing as SVGSVGElement;
}
