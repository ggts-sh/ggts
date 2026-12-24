/**
 * Scene-level SVG assembly: sceneLabel + sceneToSVGString.
 * Panel chrome: render-svg-panel-chrome.ts. Legend SVG: render-svg-legend.ts.
 */
import { groupBatchesByPanel } from "./group-batches-by-panel.js";
import { letterboxGutterRects } from "./letterbox-gutters.js";
import type { Scene, ScenePanel } from "./scene.js";
import { paintDefsSvg, type ResolvedGlow, type ResolvedGradientPaint } from "./mark-paint.js";
import { escapeXML, px, svgIdScope, themeAttr } from "./render-svg-format.js";
import { renderBatch, type PaintRenderMode } from "./render-svg-marks.js";
import {
  renderAxisTitles,
  renderGrid,
  renderPanelAxes,
  renderStrip,
} from "./render-svg-panel-chrome.js";
import { renderLegend } from "./render-svg-legend.js";
import { sceneHeadingGeometry } from "./scene-heading.js";

export function collectPaintResources(scene: Scene): {
  paints: ResolvedGradientPaint[];
  glows: ResolvedGlow[];
} {
  const paints: ResolvedGradientPaint[] = [];
  const glows: ResolvedGlow[] = [];
  const seen = new Set<string>();
  for (const batch of scene.batches) {
    if (batch.kind === "paths" || batch.kind === "rects") {
      if (batch.fillPaint !== undefined && !seen.has(batch.fillPaint.id)) {
        seen.add(batch.fillPaint.id);
        paints.push(batch.fillPaint);
      }
      if (batch.strokePaint !== undefined && !seen.has(batch.strokePaint.id)) {
        seen.add(batch.strokePaint.id);
        paints.push(batch.strokePaint);
      }
      if (batch.glow !== undefined && !seen.has(batch.glow.id)) {
        seen.add(batch.glow.id);
        glows.push(batch.glow);
      }
    } else if (batch.kind === "segments") {
      if (batch.strokePaint !== undefined && !seen.has(batch.strokePaint.id)) {
        seen.add(batch.strokePaint.id);
        paints.push(batch.strokePaint);
      }
      if (batch.glow !== undefined && !seen.has(batch.glow.id)) {
        seen.add(batch.glow.id);
        glows.push(batch.glow);
      }
    }
  }
  return { paints, glows };
}

/** Accessible name for the plot (deterministic, spec-derived). */
export function sceneLabel(scene: Scene): string {
  if (scene.title !== "") return scene.title;
  const x = scene.axes.x.title;
  const y = scene.axes.y.title;
  if (x !== "" && y !== "") return `Plot of ${y} by ${x}`;
  return "ggts plot";
}

/** Adapter compositing: chrome below/above interleaved SVG/canvas marks. */
type SceneSVGMode = "full" | "chrome-bottom" | "marks" | "chrome-top";

/** Optional paint rendering controls for pure SVG export (#591). */
export interface SceneSVGOptions {
  /** Adapter compositing: chrome below/above interleaved SVG/canvas marks. */
  mode?: SceneSVGMode;
  /** Accessible host name, otherwise derived from the scene. */
  ariaLabel?: string;
  /**
   * Within-mark paint mode. "full" emits gradients/glow; "fallback" uses solid
   * paint.fallback colors and omits glow (a11y / reduced-effects).
   */
  paintMode?: PaintRenderMode;
  /**
   * Namespace every emitted SVG id with this prefix (#1902). Ids and `url(#…)`
   * references are document-scoped, so give each chart a distinct prefix when
   * several renders share one HTML document. Omitted, ids stay `gg-*` and the
   * output is byte-identical across runs.
   */
  idPrefix?: string;
}

function renderHeadingLines(lines: readonly string[], x: number, lineHeight: number): string {
  if (lines.length === 1) return escapeXML(lines[0]!);
  return lines
    .map(
      (line, index) =>
        `<tspan x="${px(x)}" dy="${index === 0 ? "0" : px(lineHeight)}">${escapeXML(line)}</tspan>`,
    )
    .join("");
}

function renderLetterboxes(scene: Scene): string {
  let out = "";
  for (const p of scene.panels) {
    if (p.allocation === undefined) continue;
    const fill = themeAttr("letterboxFill", scene.theme);
    for (const gutter of letterboxGutterRects(p.allocation, p)) {
      out += `<rect class="gg-letterbox" x="${px(gutter.x)}" y="${px(gutter.y)}" width="${px(gutter.width)}" height="${px(gutter.height)}" fill="${fill}"/>`;
    }
  }
  return out;
}

/** The chrome of a scene as SVG text, in the slices around the marks. */
export interface SceneChromeSVG {
  /** Paper, title, and subtitle. */
  head: string;
  /** Rectangles outside a panel with a fixed aspect. */
  letterboxes: string;
  panels: {
    /** Background and grid, below the marks in the panel group. */
    below: string;
    /** Border, above the marks in the panel group. */
    above: string;
    /** Strip and axes, after the panel group. */
    after: string;
  }[];
  /** Axis titles, legends, and caption. */
  tail: string;
}

function renderPanelChrome(
  scene: Scene,
  p: ScenePanel,
  index: number,
  scope: string,
): SceneChromeSVG["panels"][number] {
  const theme = scene.theme;
  const size = `width="${px(p.width)}" height="${px(p.height)}"`;
  return {
    below:
      (theme.panel === "none"
        ? ""
        : `<rect class="gg-panel-background" ${size} fill="${themeAttr("panel", theme)}"/>`) +
      renderGrid(p, theme),
    above: theme.showPanelBorder
      ? `<rect class="gg-panel-border" ${size} fill="none" stroke="${themeAttr("panelBorder", theme)}" stroke-width="${px(theme.panelBorderWidth)}" vector-effect="non-scaling-stroke"/>`
      : "",
    after: renderStrip(p, scene, index, scope) + renderPanelAxes(p, theme),
  };
}

/**
 * The chrome of `mode`. A slice that the mode does not draw is empty. `scope` starts each id.
 * {@link sceneToSVGString} and the Svelte adapter put the marks between the slices.
 */
export function sceneChromeSVG(scene: Scene, mode: SceneSVGMode, scope: string): SceneChromeSVG {
  const bottom = mode === "full" || mode === "chrome-bottom";
  const top = mode === "full" || mode === "chrome-top";
  const theme = scene.theme;
  const ink = themeAttr("ink", theme);
  const heading = sceneHeadingGeometry(scene);
  let head = "";
  let tail = "";
  if (bottom) {
    if (theme.paper !== "none") {
      head = `<rect class="gg-paper" width="${px(scene.width)}" height="${px(scene.height)}" fill="${themeAttr("paper", theme)}"/>`;
    }
    tail = renderAxisTitles(scene);
  }
  if (top) {
    if (scene.title !== "") {
      head += `<text class="gg-title" x="${px(heading.titleX)}" y="${px(heading.titleY)}" font-size="${px(theme.titleSize)}" font-weight="${escapeXML(theme.titleWeight)}" fill="${ink}">${renderHeadingLines(heading.titleLines, heading.titleX, heading.titleLineHeight)}</text>`;
    }
    if (scene.subtitle !== "") {
      head += `<text class="gg-subtitle" x="${px(heading.titleX)}" y="${px(heading.subtitleY)}" font-size="${px(theme.subtitleSize)}" font-weight="${escapeXML(theme.subtitleWeight)}" fill="${themeAttr("subtitleColor", theme)}">${renderHeadingLines(heading.subtitleLines, heading.titleX, heading.subtitleLineHeight)}</text>`;
    }
    for (const legend of scene.legends) {
      // Deterministic gradient ids: same spec + same options => same bytes.
      // Cross-plot uniqueness comes from the scope (#1902).
      tail += renderLegend(legend, theme, `${scope}gg-ramp-${legend.scale}`);
    }
    if (scene.caption !== "") {
      tail += `<text class="gg-caption" x="${px(heading.captionX)}" y="${px(heading.captionY)}" font-size="${px(theme.captionSize)}" text-anchor="${heading.captionAnchor}" fill="${ink}">${renderHeadingLines(heading.captionLines, heading.captionX, heading.captionLineHeight)}</text>`;
    }
  }
  return {
    head,
    letterboxes: bottom ? renderLetterboxes(scene) : "",
    panels: scene.panels.map((p, i) =>
      bottom ? renderPanelChrome(scene, p, i, scope) : { below: "", above: "", after: "" },
    ),
    tail,
  };
}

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
