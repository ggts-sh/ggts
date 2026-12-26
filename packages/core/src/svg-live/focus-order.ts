/// <reference lib="dom" />
/**
 * Minimal-move DOM focus-order raising and opacity attribute patching for
 * mounted SVG batch groups.
 *
 * State per `<g class="gg-batch">` tracks marks in data order so repeated
 * focus updates move only marks whose raised status actually flipped.
 */
import type { BatchInteractionMask } from "../interaction-mask.js";
import { px } from "../render-svg-format.js";
import type { GeometryBatch } from "../scene.js";

interface FocusItem {
  readonly element: Element;
  readonly primitive: number;
  readonly leader: boolean;
  raised: boolean;
}

interface FocusOrderState {
  readonly items: FocusItem[];
  hasMask: boolean;
}

const focusStates = new WeakMap<Element, FocusOrderState>();

function adoptFocusItems(group: Element, batch: GeometryBatch): FocusItem[] {
  const items: FocusItem[] = [];
  const kids = group.children;
  let primitive = 0;
  for (let i = 0; i < kids.length; i++) {
    const element = kids[i]!;
    if (batch.kind === "paths") {
      while (
        primitive < batch.pathOffsets.length - 1 &&
        batch.pathOffsets[primitive] === batch.pathOffsets[primitive + 1]
      ) {
        primitive++;
      }
    }
    const leader = batch.kind === "glyphs" && element.getAttribute("class") === "gg-repel-leader";
    items.push({
      element,
      primitive,
      leader,
      raised: (element as SVGElement).dataset["ggFocused"] === "true",
    });
    if (batch.kind !== "glyphs" || element.tagName === "text") primitive++;
  }
  // Repel leaders omit data-gg-focused; mirror the raised state of their glyph text.
  if (batch.kind === "glyphs") {
    for (let i = items.length - 2; i >= 0; i--) {
      if (items[i]!.primitive === items[i + 1]!.primitive && items[i + 1]!.raised) {
        items[i]!.raised = true;
      }
    }
  }
  return items;
}

function writeAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
    return;
  }
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function targetAlphaAttr(
  batch: GeometryBatch,
  primitive: number,
  focused: boolean | null,
  mutedOpacity: number,
): string | null {
  const base = batch.alphas?.[primitive] ?? 1;
  const opacity = focused === false ? base * mutedOpacity : base;
  return opacity === 1 ? null : px(opacity);
}

function reorderItems(group: Element, items: readonly FocusItem[], moved: Set<FocusItem>): void {
  let last: Element | null = null;
  for (const item of items) {
    if (item.raised) continue;
    if (moved.has(item)) {
      group.insertBefore(item.element, last === null ? group.firstChild : last.nextSibling);
    }
    last = item.element;
  }
  let following: Element | null = null;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    if (!item.raised) continue;
    if (moved.has(item)) group.insertBefore(item.element, following);
    following = item.element;
  }
}

/**
 * Restore a previously mask-reordered `<g class="gg-batch">` back to data order
 * before positional batch patching runs so `group.children[j]` matches primitive `j`.
 */
export function restoreBatchDataOrder(group: Element): void {
  const state = focusStates.get(group);
  if (state === undefined || !state.hasMask || state.items.length !== group.children.length) {
    return;
  }
  const moved = new Set<FocusItem>();
  for (const item of state.items) {
    if (!item.raised) continue;
    item.raised = false;
    moved.add(item);
  }
  if (moved.size > 0) reorderItems(group, state.items, moved);
}

/**
 * Apply an interaction mask to one mounted `<g class="gg-batch">`:
 * - writes `opacity` attributes (omitted at 1) and `data-gg-focused` (omitted on repel leaders)
 * - raises focused marks after unfocused marks with minimal DOM moves
 * - restores data order and base opacity attributes when `mask` is null
 */
export function applyBatchFocusMask(
  group: Element,
  batch: GeometryBatch,
  mask: BatchInteractionMask | null,
  mutedOpacity: number,
): void {
  let state = focusStates.get(group);
  if (mask === null && (state === undefined || !state.hasMask)) return;
  if (state === undefined || state.items.length !== group.children.length) {
    state = { items: adoptFocusItems(group, batch), hasMask: mask !== null };
    focusStates.set(group, state);
  }
  const moved = new Set<FocusItem>();
  for (const item of state.items) {
    const focused = mask === null ? null : mask.isFocused(item.primitive);
    const raised = focused === true;
    writeAttr(
      item.element,
      "opacity",
      targetAlphaAttr(batch, item.primitive, focused, mutedOpacity),
    );
    writeAttr(
      item.element,
      "data-gg-focused",
      item.leader || focused === null ? null : String(focused),
    );
    if (item.raised !== raised) {
      item.raised = raised;
      moved.add(item);
    }
  }
  if (moved.size > 0) reorderItems(group, state.items, moved);
  if (mask === null) focusStates.delete(group);
  else state.hasMask = true;
}
