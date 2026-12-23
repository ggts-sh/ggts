import { fromPartial } from "@total-typescript/shoehorn";
import { expect, it } from "vitest";

import type { BatchInteractionMask, GeometryBatch, ThemeTokens } from "@ggts-sh/core";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { render } from "../helpers/render.js";

export const theme = fromPartial<ThemeTokens>({
  ink: "#111111",
  accent: "#3366ff",
  paper: "#ffffff",
  interactionMuted: 0.25,
  fontFamily: "sans-serif",
});

export const focus = (isFocused: (index: number) => boolean): BatchInteractionMask =>
  fromPartial({ isFocused });

export const range = <T>(n: number, value: (index: number) => T) =>
  Array.from({ length: n }, (_, i) => value(i));
const base = { layerIndex: 0, panelIndex: 0, alpha: 1 };
const pairs = (n: number) => Float32Array.from(range(n * 2, (i) => i));
const rowIndex = (n: number) => Uint32Array.from(range(n, (i) => i));

/** With a variant, every third path is empty, and Svelte draws no element for it. */
const isEmptyPath = (i: number, variant: number) => variant > 0 && i % 3 === variant;

/**
 * Batches of n marks. Mark i has the color "c<i>", also on each part of a label. The variant
 * changes the shapes of points, the empty paths, and the labels with a leader line.
 */
export const batches: Record<string, (n: number, variant?: number) => GeometryBatch> = {
  points: (n, variant = 0) => ({
    ...base,
    kind: "points",
    positions: pairs(n),
    rowIndex: rowIndex(n),
    size: 3,
    shape: "circle",
    shapes: range(
      n,
      (i) => (["circle", "square", "triangle", "cross"] as const)[(i + variant) % 4],
    ),
    fill: null,
    colors: range(n, (i) => `c${i}`),
  }),
  rects: (n) => ({
    ...base,
    kind: "rects",
    rects: Float32Array.from(range(n * 4, (i) => i)),
    rowIndex: rowIndex(n),
    fill: null,
    fills: range(n, (i) => `c${i}`),
  }),
  segments: (n) => ({
    ...base,
    kind: "segments",
    segments: Float32Array.from(range(n * 4, (i) => i)),
    rowIndex: rowIndex(n),
    stroke: null,
    strokes: range(n, (i) => `c${i}`),
    linewidth: 1,
  }),
  paths: (n, variant = 0) => {
    let end = 0;
    const ends = range(n, (i) => (end += isEmptyPath(i, variant) ? 0 : 2));
    return {
      ...base,
      kind: "paths",
      positions: pairs(end),
      rowIndex: rowIndex(end),
      pathOffsets: Uint32Array.from([0, ...ends]),
      strokes: range(n, (i) => `c${i}`),
      linewidth: 1,
      curve: "linear",
    };
  },
  labels: (n, variant = 0) => ({
    ...base,
    kind: "glyphs",
    positions: Float32Array.from(range(n * 2, (i) => i * 10)),
    // Every second label is away from its anchor, so it has a leader line.
    repelAnchors: Float32Array.from(
      range(n * 2, (i) => i * 10 + (Math.floor(i / 2 + variant) % 2 === 0 ? 5 : 0)),
    ),
    rowIndex: rowIndex(n),
    texts: range(n, (i) => `c${i}`),
    color: null,
    colors: range(n, (i) => `c${i}`),
    boxWidths: Float32Array.from(range(n, () => 8)),
    boxHeights: Float32Array.from(range(n, () => 4)),
    boxRadius: 1,
    boxStrokes: range(n, (i) => `c${i}`),
    size: 11,
    anchor: "middle",
  }),
};

export const markOf = (element: Element) =>
  Number(
    [element.getAttribute("fill"), element.getAttribute("stroke")]
      .find((color) => color?.startsWith("c") === true)!
      .slice(1),
  );
/** The marks in paint order; the parts of one label count once. */
export const paintOrder = (container: HTMLElement) =>
  [...container.querySelectorAll(".gg-batch > *")]
    .map((element) => markOf(element))
    .filter((mark, i, all) => mark !== all[i - 1]);

export const every4th = focus((i) => i % 4 === 0);
const second = focus((i) => i % 4 === 1);
const steps: [name: string, n: number, mask: BatchInteractionMask | null, variant?: number][] = [
  ["no mask", 12, null],
  ["a mask", 12, every4th],
  ["another mask", 12, second],
  ["the same mask on more marks", 17, second],
  ["the same mask on fewer marks", 6, second],
  ["another variant", 12, second, 1],
  ["the next variant", 12, second, 2],
  ["the first variant again", 12, second],
  ["most marks focused", 12, focus((i) => i % 4 !== 0)],
  ["only the last mark focused", 12, focus((i) => i === 11)],
  ["all marks focused", 12, focus(() => true)],
  ["no mark focused", 12, focus(() => false)],
  ["no mask again", 12, null],
];

/** One test for each kind of mark. */
export function paintOrderCases(): void {
  it.each(Object.keys(batches))("%s: focused marks are last through each change", async (kind) => {
    const props = { batch: batches[kind](12), theme, focusMask: null };
    const { container, rerender } = render(BatchFocusHarness, props);
    const parts = container.querySelectorAll(".gg-batch > *").length;
    for (const [name, n, mask, variant = 0] of steps) {
      await rerender({ batch: batches[kind](n, variant), theme, focusMask: mask });
      const all = range(n, (i) => i).filter((i) => kind !== "paths" || !isEmptyPath(i, variant));
      const expected =
        mask === null
          ? all
          : [...all.filter((i) => !mask.isFocused(i)), ...all.filter((i) => mask.isFocused(i))];
      expect(paintOrder(container), name).toEqual(expected);
    }
    expect(container.querySelectorAll(".gg-batch > *")).toHaveLength(parts);
  });
}
