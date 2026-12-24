import type { RefObject } from "react";
import { groupBatchesByPanel, planStrata, sceneToSVGString } from "@ggts-sh/core";
import type { BatchInteractionMask, GeometryBatch, Scene } from "@ggts-sh/core";
import { cssColorResolver, drawStratum, sizeCanvasForDpr } from "@ggts-sh/core/dom";
import { mountSceneSvg, type LiveSvgHandle } from "@ggts-sh/core/svg-live";
import { useHostLayoutEffect } from "./host-effect.js";

const STRATUM_STYLE = "position:absolute;inset:0;pointer-events:none";
type SvgMode = "full" | "chrome-bottom" | "marks" | "chrome-top";
type Slot = { backend: "canvas" | "svg"; batches: GeometryBatch[]; mode: SvgMode };

function slots(scene: Scene, strata: ReturnType<typeof planStrata>): Slot[] {
  if (!strata.some((s) => s.backend === "canvas")) {
    return [{ backend: "svg", batches: scene.batches, mode: "full" }];
  }
  return [
    { backend: "svg", batches: [], mode: "chrome-bottom" },
    ...strata.map((stratum): Slot => ({ ...stratum, mode: "marks" })),
    { backend: "svg", batches: [], mode: "chrome-top" },
  ];
}

function slotSvg(scene: Scene, slot: Slot, prefix: string, label?: string): string {
  const svg = sceneToSVGString(
    { ...scene, batches: slot.batches },
    {
      mode: slot.mode,
      idPrefix: prefix,
      ...(label !== undefined && { ariaLabel: label }),
    },
  );
  return slot.mode === "marks" || slot.mode === "chrome-top"
    ? svg.replace('role="img"', 'aria-hidden="true"')
    : svg;
}

export function renderStackHTML(
  scene: Scene,
  strata: ReturnType<typeof planStrata>,
  prefix: string,
  label?: string,
): string {
  return slots(scene, strata)
    .map((slot, index) =>
      slot.backend === "canvas"
        ? `<canvas class="gg-stratum gg-canvas" aria-hidden="true" style="${STRATUM_STYLE}"></canvas>`
        : `<div class="gg-stratum gg-svg-host" style="${STRATUM_STYLE}">${slotSvg(scene, slot, `${prefix}-${index}`, label)}</div>`,
    )
    .join("");
}

function maskBatch(
  group: Element,
  batch: GeometryBatch,
  mask: BatchInteractionMask | null,
  mutedOpacity: number,
): void {
  let primitive = 0;
  for (const element of group.children) {
    if (!(element instanceof SVGElement)) continue;
    if (batch.kind === "paths") {
      while (
        primitive < batch.pathOffsets.length - 1 &&
        batch.pathOffsets[primitive] === batch.pathOffsets[primitive + 1]
      )
        primitive++;
    }
    const muted = mask !== null && !mask.isFocused(primitive);
    element.style.opacity = muted
      ? String(Number(element.getAttribute("opacity") ?? 1) * mutedOpacity)
      : "";
    // Label backgrounds and their following text represent the same mark.
    if (batch.kind !== "glyphs" || element.tagName === "text") primitive++;
  }
}

/** The SVG hosts that carry the opacity of a mask. */
const masked = new WeakSet<HTMLElement>();

function maskMarks(
  host: HTMLElement,
  scene: Scene,
  batches: GeometryBatch[],
  masks: readonly (BatchInteractionMask | null)[],
): void {
  // Without a mask, only a host that still has an earlier mask needs the walk over its marks.
  if (masks.some((mask) => mask !== null)) masked.add(host);
  else if (!masked.delete(host)) return;
  const grouped = groupBatchesByPanel(scene.panels.length, batches, true);
  for (const [panelIndex, panelBatches] of grouped.byPanel.entries()) {
    const groups = host.querySelectorAll(
      `.gg-panel[data-panel="${panelIndex}"] > .gg-marks > .gg-batch`,
    );
    for (const [batchIndex, batch] of panelBatches.entries()) {
      const group = groups[batchIndex];
      if (group === undefined) continue;
      const mask = masks[grouped.indices![panelIndex]![batchIndex]!] ?? null;
      maskBatch(group, batch, mask, scene.theme.interactionMuted);
    }
  }
}

export function destroyAllLives(lives: Map<number, LiveSvgHandle>): void {
  for (const handle of lives.values()) handle.destroy();
  lives.clear();
}

/**
 * The markup of each SVG host and its scene. New nodes need a new text layout, so equal markup
 * keeps them. A paint that changes only masks has the same scene and builds no markup.
 * The scene is enough: the strata come from the same model as the scene, the id prefix is fixed for
 * a host, the markup uses CSS variables, so a theme change does not alter it, and `labelStrata`
 * writes a new label.
 */
const written = new WeakMap<HTMLElement, { scene: Scene; markup: string }>();

/** Write a new label. It is no reason to paint the marks again. */
export function labelStrata(
  stack: HTMLDivElement,
  lives: ReadonlyMap<number, LiveSvgHandle>,
  label: string,
): void {
  for (const svg of stack.querySelectorAll(".gg-svg-host > svg")) {
    svg.setAttribute("aria-label", label);
    // A live SVG keeps the title of its scene.
    if (lives.size === 0) svg.querySelector(":scope > title")!.textContent = label;
  }
}

function syncSvgSlot(
  element: HTMLElement,
  scene: Scene,
  slot: Slot,
  lives: Map<number, LiveSvgHandle>,
  index: number,
  prefix: string,
  label?: string,
): void {
  element.className = "gg-stratum gg-svg-host";
  if (slot.mode === "full") {
    // Full mode never reads the entry. Dropping it releases the old scene.
    written.delete(element);
    let live = lives.get(index);
    if (live === undefined) {
      element.replaceChildren();
      live = mountSceneSvg(element, scene, { idPrefix: prefix });
      lives.set(index, live);
    } else if (live.scene !== scene) live.update(scene);
    if (label !== undefined) live.svg.setAttribute("aria-label", label);
  } else {
    lives.get(index)?.destroy();
    lives.delete(index);
    const last = written.get(element);
    if (last?.scene === scene) return;
    const markup = slotSvg(scene, slot, prefix, label);
    if (last?.markup !== markup) element.innerHTML = markup;
    written.set(element, { scene, markup });
  }
}

type Paint = {
  scene: Scene;
  ratio: number;
  masks: readonly (BatchInteractionMask | null)[];
};

/** The last paint of each canvas. */
const paints = new WeakMap<HTMLCanvasElement, Paint>();

function samePaint(last: Paint | undefined, next: Paint): boolean {
  return (
    last?.scene === next.scene &&
    last.ratio === next.ratio &&
    next.masks.every((mask, batch) => mask === last.masks[batch])
  );
}

/** `repaint` draws a canvas also when its scene and masks did not change. */
export function syncStrata(
  stack: HTMLDivElement,
  scene: Scene,
  strata: ReturnType<typeof planStrata>,
  lives: Map<number, LiveSvgHandle>,
  prefix: string,
  label?: string,
  interactionMasks: readonly (BatchInteractionMask | null)[] = [],
  repaint = false,
): boolean {
  const planned = slots(scene, strata);
  const sceneIndexes = new Map(scene.batches.map((batch, index) => [batch, index]));
  while (stack.childElementCount > planned.length) {
    const index = stack.childElementCount - 1;
    lives.get(index)?.destroy();
    lives.delete(index);
    stack.lastElementChild?.remove();
  }
  let painted = true;
  for (const [index, slot] of planned.entries()) {
    const existing = stack.children[index];
    const tag = slot.backend === "canvas" ? "CANVAS" : "DIV";
    let element: HTMLElement;
    if (existing instanceof HTMLElement && existing.tagName === tag) element = existing;
    else {
      lives.get(index)?.destroy();
      lives.delete(index);
      element = document.createElement(tag.toLowerCase());
      if (existing === undefined) stack.append(element);
      else stack.replaceChild(element, existing);
    }
    element.style.cssText = STRATUM_STYLE;
    const masks = slot.batches.map((batch) => interactionMasks[sceneIndexes.get(batch)!] ?? null);
    if (element instanceof HTMLCanvasElement) {
      element.className = "gg-stratum gg-canvas";
      element.setAttribute("aria-hidden", "true");
      const context = element.getContext("2d");
      if (context === null) {
        painted = false;
        continue;
      }
      const next: Paint = { scene, ratio: window.devicePixelRatio || 1, masks };
      if (!repaint && samePaint(paints.get(element), next)) continue;
      sizeCanvasForDpr(element, context, scene.width, scene.height, next.ratio);
      drawStratum(
        context,
        scene,
        slot.batches,
        cssColorResolver(element),
        masks.some((mask) => mask !== null) ? { focusMasks: masks } : undefined,
      );
      paints.set(element, next);
      continue;
    }
    syncSvgSlot(element, scene, slot, lives, index, `${prefix}-${index}`, label);
    maskMarks(element, scene, slot.batches, masks);
  }
  return painted;
}

/**
 * Canvas marks take their colors from CSS variables, so a theme change needs a new paint.
 * One observer serves all paints: a restart loses a theme change that comes with a new focus.
 */
export function useThemeRepaint(
  stack: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  repaint: RefObject<() => void>,
): void {
  useHostLayoutEffect(() => {
    const element = stack.current;
    if (!enabled || element === null) return () => {};
    const observer = new MutationObserver(() => {
      repaint.current();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    // A local theme provider can override canvas CSS without replacing chart props.
    observer.observe(element, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      observer.disconnect();
    };
  }, [enabled]);
}
