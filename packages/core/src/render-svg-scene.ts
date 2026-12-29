/**
 * Scene-level SVG assembly: sceneToSVGString.
 * Chrome helpers: render-svg-chrome.ts (re-exported here for compat).
 * Panel chrome: render-svg-panel-chrome.ts. Legend SVG: render-svg-legend.ts.
 */
import { groupBatchesByPanel } from "./group-batches-by-panel.js";
import { paintDefsSvg } from "./mark-paint.js";
import {
  collectPaintResources,
  sceneChromeSVG,
  sceneLabel,
  type SceneSVGOptions,
} from "./render-svg-chrome.js";
import { escapeXML, px, svgIdScope } from "./render-svg-format.js";
import { renderBatch } from "./render-svg-marks.js";
import type { Scene } from "./scene.js";

export {
  collectPaintResources,
  sceneChromeSVG,
  sceneLabel,
  type SceneSVGOptions,
} from "./render-svg-chrome.js";

/** Serialize a computed Scene to a standalone SVG string. */
export function sceneToSVGString(scene: Scene, options: SceneSVGOptions = {}): string {
  const paintMode = options.paintMode ?? "full";
  const scope = svgIdScope(options.idPrefix);
  const mode = options.mode ?? "full";
  const theme = scene.theme;
  const chrome = sceneChromeSVG(scene, mode, scope);
  const label = escapeXML(options.ariaLabel ?? sceneLabel(scene));
  const layout = scene.layout === undefined ? "" : ` data-gg-layout="${scene.layout}"`;
  // Panel clip paths (decision 0008/0010 follow-up: marks clip to their
  // panel rect — jitter offsets, se ribbons, and pinned domains stay inside).
  // clipPathUnits is userSpaceOnUse, resolved in the coordinate system of the
  // REFERENCING group, which is panel-translated — so rects sit at 0,0.
  const clips = scene.panels
    .map((p, i) =>
      p.clip === false
        ? ""
        : `<clipPath id="${scope}gg-clip-${i}"><rect width="${px(p.width)}" height="${px(p.height)}"/></clipPath>`,
    )
    .join("");
  const { paints, glows } = collectPaintResources(scene);
  const paintDefs = paintMode === "full" ? paintDefsSvg(paints, glows, scope) : "";
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px(scene.width)}" height="${px(scene.height)}" viewBox="0 0 ${px(scene.width)} ${px(scene.height)}" role="img" aria-label="${label}" class="gg-plot"${layout} font-family="${escapeXML(theme.fontFamily)}" font-size="${px(theme.fontSize)}" font-weight="${escapeXML(theme.fontWeight)}" font-variant-numeric="tabular-nums" text-rendering="optimizeLegibility" shape-rendering="geometricPrecision">`,
    `<title>${label}</title>`,
    chrome.head,
    `<defs>${clips}${paintDefs}</defs>`,
    chrome.letterboxes,
  ];
  if (mode !== "chrome-top") {
    const { byPanel } = groupBatchesByPanel(scene.panels.length, scene.batches, false);
    for (const [i, p] of scene.panels.entries()) {
      const { below, above, after } = chrome.panels[i]!;
      const batches = byPanel[i]!;
      const clip = `url(#${scope}gg-clip-${i})`;
      const perBatchClip =
        p.clip !== false &&
        batches.some((batch) => batch.kind === "glyphs" && batch.clip === false);
      parts.push(
        `<g class="gg-panel" data-panel="${i}" transform="translate(${px(p.x)},${px(p.y)})">`,
        below,
        `<g class="gg-marks"${p.clip === false || perBatchClip ? "" : ` clip-path="${clip}"`}>`,
      );
      if (mode !== "chrome-bottom") {
        for (const batch of batches) {
          const unclipped = batch.kind === "glyphs" && batch.clip === false;
          const clipPath = perBatchClip && !unclipped ? clip : undefined;
          parts.push(renderBatch(batch, theme, paintMode, scope, clipPath));
        }
      }
      parts.push("</g>", above, "</g>", after);
    }
  }
  parts.push(chrome.tail, "</svg>");
  return parts.join("");
}
