import type { RefObject } from "react";
import { groupBatchesByPanel, planStrata, sceneToSVGString } from "@ggts-sh/core/internal";
import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import type { GeometryBatch, Scene } from "@ggts-sh/core";
import { getCanvasPainter, observeThemeChanges, registerCanvasPainter } from "@ggts-sh/core/dom";
import {
  applyBatchFocusMask,
  createElements,
  mountSceneSvg,
  type LiveSvgHandle,
} from "@ggts-sh/core/svg-live";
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
      applyBatchFocusMask(group, batch, mask, scene.theme.interactionMuted);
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

function setSvgLabel(svg: Element, label: string): void {
  if (svg.getAttribute("aria-label") !== label) svg.setAttribute("aria-label", label);
  const title = svg.querySelector(":scope > title");
  if (title !== null && title.textContent !== label) title.textContent = label;
}

/** Write a new label on accessible strata, leaving aria-hidden strata untouched. */
export function labelStrata(stack: HTMLDivElement, label: string): void {
  for (const svg of stack.querySelectorAll(".gg-svg-host > svg")) {
    if (svg.getAttribute("aria-hidden") === "true") continue;
    setSvgLabel(svg, label);
  }
}

function syncSvgSlot(
  element: HTMLElement,
  scene: Scene,
  slot: Slot,
  lives: Map<number, LiveSvgHandle>,
  index: number,
  prefix: string,
  masks: readonly (BatchInteractionMask | null)[],
  label?: string,
): void {
  element.className = "gg-stratum gg-svg-host";
  if (slot.mode === "full") {
    // Full mode never reads the entry. Dropping it releases the old scene.
    written.delete(element);
    let live = lives.get(index);
    if (live === undefined) {
      live = mountSceneSvg(element, scene, { idPrefix: prefix, adopt: true });
      lives.set(index, live);
      live.applyMasks(masks);
    } else if (live.scene === scene) {
      live.applyMasks(masks);
    } else {
      live.update(scene, masks);
    }
    if (label !== undefined) setSvgLabel(live.svg, label);
  } else {
    lives.get(index)?.destroy();
    lives.delete(index);
    const last = written.get(element);
    if (last?.scene === scene) return;
    const markup = slotSvg(scene, slot, prefix, label);
    if (last?.markup !== markup) element.replaceChildren(createElements(markup));
    written.set(element, { scene, markup });
  }
}

let pendingCanvasLoad: Promise<boolean> | null = null;

/** Load `@ggts-sh/core/canvas` on demand and register `paintStratum` once. */
export function ensureCanvasPainter(): Promise<boolean> {
  if (getCanvasPainter() !== null) return Promise.resolve(true);
  pendingCanvasLoad ??= import("@ggts-sh/core/canvas")
    .then((mod) => {
      if (getCanvasPainter() === null) registerCanvasPainter(mod.paintStratum);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      pendingCanvasLoad = null;
    });
  return pendingCanvasLoad;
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
  onPainted?: (stratumKey: string) => void,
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
      const painter = getCanvasPainter();
      if (painter === null) {
        painted = false;
        continue;
      }
      if (painter(element, scene, slot.batches, masks, repaint)) onPainted?.(`canvas:${index}`);
      else painted = false;
      continue;
    }
    syncSvgSlot(element, scene, slot, lives, index, `${prefix}-${index}`, masks, label);
    if (slot.mode !== "full") maskMarks(element, scene, slot.batches, masks);
  }
  return painted;
}

/**
 * Canvas marks take their colors from CSS variables, so a theme change needs a new paint.
 * One observer serves all paints: a restart loses a theme change that comes with a new focus.
 */
export function useThemeRepaint(
  container: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  repaint: RefObject<() => void>,
): void {
  useHostLayoutEffect(() => {
    const element = container.current;
    if (!enabled || element === null) return () => {};
    return observeThemeChanges(element, () => {
      repaint.current();
    });
  }, [enabled]);
}
