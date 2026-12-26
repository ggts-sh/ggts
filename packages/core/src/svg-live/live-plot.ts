/// <reference lib="dom" />
/**
 * Live SVG plot handle (#1471): mount a Scene as real DOM once, then patch
 * updates in place instead of re-serializing + innerHTML-swapping.
 *
 * Strategy per update:
 * - sceneSignature mismatch → full remount (today's behavior; always safe).
 * - marks (the 10k-node hot path) → positional attribute patching via
 *   patchBatchGroup; a batch that refuses rebuilds from its renderBatch
 *   string.
 * - chrome (axes, grids, strips, legends — tens of nodes) → re-serialized
 *   through the SAME string emitters; unchanged markup keeps its DOM nodes,
 *   changed markup is swapped per subtree, so parity with renderToSVGString
 *   is by construction, tick-count changes included.
 *
 * Theme roles keep the string renderer's `var(--gg-*, fallback)` values, so
 * CSS custom-property overrides behave exactly as with the static render.
 * Defs/legend ids are shared with the string renderer; `idPrefix` namespaces
 * them per plot so two live plots can share one document (#1902).
 */
import type { BatchInteractionMask } from "../interaction-mask.js";
import { letterboxGutterRects } from "../letterbox-gutters.js";
import type { GeometryBatch, Scene, ScenePanel } from "../scene.js";
import { groupBatchesByPanel } from "../group-batches-by-panel.js";
import { themeVar } from "../theme.js";
import { paintDefsSvg } from "../mark-paint.js";
import { countMarks, renderBatch, type PaintRenderMode } from "../render-svg-marks.js";
import { px, svgIdScope } from "../render-svg-format.js";
import { PipelineError } from "../pipeline/public-api.js";
import { collectPaintResources, sceneLabel, sceneToSVGString } from "../render-svg-scene.js";
import { sceneHeadingGeometry } from "../scene-heading.js";

import { adoptSvg } from "./adopt.js";
import { appendCircles, isPlainCircles } from "./clone-circles.js";
import { applyBatchFocusMask, restoreBatchDataOrder } from "./focus-order.js";
import { createChromePatcher } from "./patch-chrome.js";
import { patchBatchGroup } from "./patch-marks.js";
import { createElements } from "./patch-markup.js";
import { sceneSignature } from "./signature.js";

const DEFAULT_MAX_MARKS = 100_000;
const NO_ROWS = new Uint32Array(0);

export interface LiveSvgOptions {
  /** Refuse to mount/update scenes with more marks than this (default 100_000). */
  maxMarks?: number;
  /** Within-mark paint mode, same contract as renderToSVGString. */
  paintMode?: PaintRenderMode;
  /** Document id scope, same contract as renderToSVGString (#1902). */
  idPrefix?: string;
  /**
   * Adopt an existing SSR-rendered `<svg class="gg-plot">` instead of
   * rebuilding DOM on mount (`true` checks `root.firstElementChild`). Falls back
   * to a fresh mount when absent or structurally incompatible.
   */
  adopt?: SVGSVGElement | boolean;
}

export interface LiveSvgHandle {
  /** The mounted root <svg> element. */
  readonly svg: SVGSVGElement;
  /** The currently mounted scene. */
  readonly scene: Scene;
  /**
   * Patch the mounted DOM to `next`. Structurally identical scenes take the
   * positional fast path; any structural change remounts the affected
   * subtree (batch group, or the whole plot when the skeleton changed).
   * Pass `masks` to update per-batch focus/mute presentation in the same pass;
   * omitting `masks` clears any active masks.
   */
  update(next: Scene, masks?: readonly (BatchInteractionMask | null)[]): void;
  /**
   * Apply per-batch focus masks (`opacity` attributes, `data-gg-focused`, and
   * minimal-move DOM focus-order raising) without patching mark geometry.
   */
  applyMasks(masks: readonly (BatchInteractionMask | null)[]): void;
  /** Remove the plot's <svg> from its parent. */
  destroy(): void;
}

/** Set textContent only when the label actually moved. */
function writeText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** setAttribute only when the serialized value actually moved. */
function writeIfChanged(el: Element, name: string, nextValue: string): void {
  if (el.getAttribute(name) !== nextValue) el.setAttribute(name, nextValue);
}

/** Numeric attr write with px formatting, compare-before-write. */
function writeNumAttr(el: Element, name: string, value: number): void {
  writeIfChanged(el, name, px(value));
}

function usesPerBatchClip(panel: ScenePanel, batches: readonly GeometryBatch[]): boolean {
  return (
    panel.clip !== false && batches.some((batch) => batch.kind === "glyphs" && batch.clip === false)
  );
}

function batchClipPath(
  batch: GeometryBatch,
  perBatchClip: boolean,
  idScope: string,
  panelIndex: number,
): string | undefined {
  const unclipped = batch.kind === "glyphs" && batch.clip === false;
  return perBatchClip && !unclipped ? `url(#${idScope}gg-clip-${panelIndex})` : undefined;
}

const parseFragment = (markup: string): Element[] => Array.from(createElements(markup).children);

/**
 * Mount a computed Scene as live, patchable SVG DOM under `root`.
 * Initial mount reuses the string renderer (markup identical to
 * renderToSVGString), so mount cost and output parity are unchanged.
 */
export function mountSceneSvg(
  root: Element,
  scene: Scene,
  options: LiveSvgOptions = {},
): LiveSvgHandle {
  const maxMarks = options.maxMarks ?? DEFAULT_MAX_MARKS;
  const paintMode = options.paintMode ?? "full";
  const idPrefix = options.idPrefix;
  const idScope = svgIdScope(idPrefix);
  const checkMarks = (s: Scene): void => {
    const marks = countMarks(s);
    if (marks > maxMarks) {
      throw new PipelineError(
        "max-marks-exceeded",
        "/layers",
        `The plot renders ${marks} marks, more than maxMarks (${maxMarks}). ` +
          "Raise maxMarks explicitly or reduce the data.",
      );
    }
  };
  checkMarks(scene);

  const renderToNode = (s: Scene): SVGSVGElement => {
    // Plain circles get an empty group here, and then clones instead of text.
    const batches = s.batches.map((batch) =>
      isPlainCircles(batch) ? { ...batch, rowIndex: NO_ROWS } : batch,
    );
    const markup = sceneToSVGString(
      { ...s, batches },
      { paintMode, ...(idPrefix === undefined ? {} : { idPrefix }) },
    );
    const fresh = createElements(markup).firstElementChild;
    if (fresh === null) {
      throw new PipelineError("renderer-failure", "", "The SVG renderer produced no output.");
    }
    const groups = fresh.querySelectorAll("g.gg-marks > g.gg-batch");
    const { byPanel } = groupBatchesByPanel(s.panels.length, s.batches, false);
    byPanel.flat().forEach((batch, i) => {
      if (isPlainCircles(batch)) appendCircles(groups[i]!, batch, s.theme);
    });
    return fresh as SVGSVGElement;
  };

  let current = scene;
  let signature = sceneSignature(scene);
  const candidate =
    options.adopt === true
      ? root.firstElementChild
      : options.adopt === false || options.adopt === undefined
        ? null
        : options.adopt;
  const adopted = adoptSvg(candidate, scene, idScope, paintMode);
  let svg: SVGSVGElement;
  if (adopted === null) {
    svg = renderToNode(scene);
    if (candidate !== null && candidate.parentNode === root) candidate.replaceWith(svg);
    else root.append(svg);
  } else {
    svg = adopted;
    if (svg.parentNode !== root) root.append(svg);
  }
  const chrome = createChromePatcher({ svg: () => svg, idScope, parseFragment });

  const remount = (next: Scene): void => {
    const fresh = renderToNode(next);
    svg.replaceWith(fresh);
    svg = fresh;
    current = next;
    signature = sceneSignature(next);
    hasActiveMask = false;
  };

  const patchRoot = (next: Scene): void => {
    const theme = next.theme;
    writeNumAttr(svg, "width", next.width);
    writeNumAttr(svg, "height", next.height);
    writeIfChanged(svg, "viewBox", `0 0 ${px(next.width)} ${px(next.height)}`);
    writeIfChanged(svg, "aria-label", sceneLabel(next));
    writeIfChanged(svg, "font-family", theme.fontFamily);
    writeNumAttr(svg, "font-size", theme.fontSize);
    writeIfChanged(svg, "font-weight", String(theme.fontWeight));
    if (next.layout === undefined) delete svg.dataset["ggLayout"];
    else writeIfChanged(svg, "data-gg-layout", next.layout);
    const titleEl = svg.querySelector(":scope > title");
    if (titleEl !== null) writeText(titleEl, sceneLabel(next));
    const paper = svg.querySelector(":scope > rect.gg-paper");
    if (paper !== null) {
      writeNumAttr(paper, "width", next.width);
      writeNumAttr(paper, "height", next.height);
      writeIfChanged(paper, "fill", themeVar("paper", theme));
    }
    const ink = themeVar("ink", theme);
    const heading = sceneHeadingGeometry(next);
    const patchLines = (
      el: Element,
      lines: readonly string[],
      x: number,
      lineHeight: number,
    ): void => {
      if (lines.length === 1) {
        writeText(el, lines[0]!);
        return;
      }
      const tspans = el.querySelectorAll(":scope > tspan");
      for (let i = 0; i < tspans.length; i++) {
        const tspan = tspans[i]!;
        writeNumAttr(tspan, "x", x);
        writeIfChanged(tspan, "dy", i === 0 ? "0" : px(lineHeight));
        writeText(tspan, lines[i]!);
      }
    };
    const patchHeadline = (
      cls: string,
      lines: readonly string[],
      x: number,
      y: number,
      size: number,
      weight: number,
      lineHeight: number,
      fill = ink,
    ): void => {
      const el = svg.querySelector(`:scope > text.${cls}`);
      if (el === null) return; // presence is signature-stable
      writeNumAttr(el, "x", x);
      writeNumAttr(el, "y", y);
      writeNumAttr(el, "font-size", size);
      writeIfChanged(el, "font-weight", String(weight));
      writeIfChanged(el, "fill", fill);
      patchLines(el, lines, x, lineHeight);
    };
    if (next.title !== "") {
      patchHeadline(
        "gg-title",
        heading.titleLines,
        heading.titleX,
        heading.titleY,
        theme.titleSize,
        theme.titleWeight,
        heading.titleLineHeight,
      );
    }
    if (next.subtitle !== "") {
      patchHeadline(
        "gg-subtitle",
        heading.subtitleLines,
        heading.titleX,
        heading.subtitleY,
        theme.subtitleSize,
        theme.subtitleWeight,
        heading.subtitleLineHeight,
        themeVar("subtitleColor", theme),
      );
    }
    if (next.caption !== "") {
      const el = svg.querySelector(":scope > text.gg-caption");
      if (el !== null) {
        writeNumAttr(el, "x", heading.captionX);
        writeNumAttr(el, "y", heading.captionY);
        writeNumAttr(el, "font-size", theme.captionSize);
        writeIfChanged(el, "text-anchor", heading.captionAnchor);
        writeIfChanged(el, "fill", ink);
        patchLines(el, heading.captionLines, heading.captionX, heading.captionLineHeight);
      }
    }
  };

  const patchDefs = (next: Scene): void => {
    const defs = svg.querySelector(":scope > defs");
    if (defs === null) return;
    // Panel clip paths lead the defs block (one per clipped panel).
    const clips = Array.from(defs.children).filter((c) => c.tagName === "clipPath");
    let i = 0;
    for (const p of next.panels) {
      if (p.clip === false) continue;
      const rect = clips[i]?.querySelector("rect");
      i++;
      if (rect === null || rect === undefined) continue;
      writeNumAttr(rect, "width", p.width);
      writeNumAttr(rect, "height", p.height);
    }
    // Paint defs: rebuild only when the serialized paint set actually moved.
    const { paints, glows } = collectPaintResources(next);
    const paintMarkup = paintMode === "full" ? paintDefsSvg(paints, glows, idScope) : "";
    const prev = collectPaintResources(current);
    const prevMarkup = paintMode === "full" ? paintDefsSvg(prev.paints, prev.glows, idScope) : "";
    if (paintMarkup === prevMarkup) return;
    for (const c of Array.from(defs.children)) {
      if (c.tagName !== "clipPath") c.remove();
    }
    defs.append(...parseFragment(paintMarkup));
  };

  const patchLetterbox = (next: Scene): void => {
    const gutters = svg.querySelectorAll(":scope > rect.gg-letterbox");
    if (gutters.length === 0) return;
    const fill = themeVar("letterboxFill", next.theme);
    let k = 0;
    for (const p of next.panels) {
      if (p.allocation === undefined) continue;
      for (const g of letterboxGutterRects(p.allocation, p)) {
        const el = gutters[k];
        k++;
        if (el === undefined) return;
        writeNumAttr(el, "x", g.x);
        writeNumAttr(el, "y", g.y);
        writeNumAttr(el, "width", g.width);
        writeNumAttr(el, "height", g.height);
        writeIfChanged(el, "fill", fill);
      }
    }
  };

  /** Returns false on any structural drift — caller remounts. */
  const patchPanel = (
    next: Scene,
    index: number,
    panel: ScenePanel,
    nextBatches: readonly GeometryBatch[],
    prevBatches: readonly GeometryBatch[] | undefined,
  ): boolean => {
    const theme = next.theme;
    const group = svg.querySelector(`g.gg-panel[data-panel="${index}"]`);
    if (group === null) return false;
    writeIfChanged(group, "transform", `translate(${px(panel.x)},${px(panel.y)})`);
    const background = group.querySelector(":scope > rect.gg-panel-background");
    if (background !== null) {
      writeNumAttr(background, "width", panel.width);
      writeNumAttr(background, "height", panel.height);
      writeIfChanged(background, "fill", themeVar("panel", theme));
    }
    const marks = group.querySelector(":scope > g.gg-marks");
    if (marks === null) return false;
    const perBatchClip = usesPerBatchClip(panel, nextBatches);
    chrome.patchGrid(current, next, index, group, marks);
    // Marks: positional batch patching with per-batch rebuild fallback.
    if (panel.clip === false || perBatchClip) marks.removeAttribute("clip-path");
    else writeIfChanged(marks, "clip-path", `url(#${idScope}gg-clip-${index})`);
    if (prevBatches === undefined) return false;
    const batchGroups = marks.querySelectorAll(":scope > g.gg-batch");
    if (batchGroups.length !== nextBatches.length) return false;
    for (let b = 0; b < nextBatches.length; b++) {
      const g = batchGroups[b] as SVGGElement;
      const batch = nextBatches[b]!;
      // Restore data order before positional patching so group.children[j] matches primitive j.
      if (hasActiveMask) restoreBatchDataOrder(g);
      const clipPath = batchClipPath(batch, perBatchClip, idScope, index);
      if (clipPath === undefined) g.removeAttribute("clip-path");
      else writeIfChanged(g, "clip-path", clipPath);
      const ctx = { theme, paintMode, idScope, ...(clipPath !== undefined && { clipPath }) };
      const ok = patchBatchGroup(g, prevBatches[b]!, batch, ctx);
      if (!ok) {
        const fresh = parseFragment(renderBatch(batch, theme, paintMode, idScope, clipPath));
        if (fresh[0] === undefined) return false;
        g.replaceWith(fresh[0]);
      }
    }
    const border = group.querySelector(":scope > rect.gg-panel-border");
    if (border !== null) {
      writeNumAttr(border, "width", panel.width);
      writeNumAttr(border, "height", panel.height);
    }
    return true;
  };

  let hasActiveMask = false;
  const applyMasks = (masks: readonly (BatchInteractionMask | null)[] = []): void => {
    const anyMask = masks.some((mask) => mask !== null);
    if (!anyMask && !hasActiveMask) return;
    hasActiveMask = anyMask;
    const grouped = groupBatchesByPanel(current.panels.length, current.batches, true);
    for (const [panelIndex, panelBatches] of grouped.byPanel.entries()) {
      const groups = svg.querySelectorAll(
        `.gg-panel[data-panel="${panelIndex}"] > .gg-marks > .gg-batch`,
      );
      for (const [batchIndex, batch] of panelBatches.entries()) {
        const group = groups[batchIndex];
        if (group === undefined) continue;
        const mask = masks[grouped.indices![panelIndex]![batchIndex]!] ?? null;
        applyBatchFocusMask(group, batch, mask, current.theme.interactionMuted);
      }
    }
  };

  return {
    get svg() {
      return svg;
    },
    get scene() {
      return current;
    },
    update(next: Scene, masks?: readonly (BatchInteractionMask | null)[]): void {
      checkMarks(next);
      try {
        if (sceneSignature(next) !== signature) {
          remount(next);
          if (masks !== undefined && masks.some((mask) => mask !== null)) applyMasks(masks);
          return;
        }
        patchRoot(next);
        patchDefs(next);
        patchLetterbox(next);
        // Group once per update, not once per panel (O(P² + P·B) otherwise).
        const { byPanel } = groupBatchesByPanel(next.panels.length, next.batches, false);
        const { byPanel: prevByPanel } = groupBatchesByPanel(
          current.panels.length,
          current.batches,
          false,
        );
        for (let i = 0; i < next.panels.length; i++) {
          if (!patchPanel(next, i, next.panels[i]!, byPanel[i]!, prevByPanel[i])) {
            remount(next);
            if (masks !== undefined && masks.some((mask) => mask !== null)) applyMasks(masks);
            return;
          }
        }
        chrome.patchStrips(current, next);
        chrome.patchAxes(current, next);
        chrome.patchAxisTitles(current, next);
        chrome.patchLegends(current, next);
        current = next;
        applyMasks(masks);
      } catch (error) {
        if (error instanceof PipelineError) throw error;
        throw new PipelineError(
          "renderer-failure",
          "",
          `The live SVG update failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
    applyMasks(masks: readonly (BatchInteractionMask | null)[]): void {
      applyMasks(masks);
    },
    destroy(): void {
      svg.remove();
    },
  };
}

/** Re-exported for parity assertions and custom drivers. */
export { sceneSignature };
