import { fromPartial } from "@total-typescript/shoehorn";
import { expect, it } from "vitest";

import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import type { GeometryBatch, ThemeTokens } from "@ggts-sh/core";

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
export const every4th = focus((i) => i % 4 === 0);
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

const second = focus((i) => i % 4 === 1);
type Step = [name: string, n: number, mask: BatchInteractionMask | null, variant?: number];
const steps: Step[] = [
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

const serverLine = (i: number) =>
  `<line x1="${i * 4}" y1="${i * 4 + 1}" x2="${i * 4 + 2}" y2="${i * 4 + 3}" stroke="c${i}" stroke-width="1"${
    every4th.isFocused(i) ? ' data-gg-focused="true"' : ' opacity="0.25" data-gg-focused="false"'
  }></line>`;
/** HTML from the server for 5 segments with the mask every4th. The server test keeps it current. */
export const serverBody = `<!--[--><svg width="100" height="100"><g class="gg-batch gg-segments" data-layer="0"><!---->${[
  1, 2, 3, 0, 4,
]
  .map((i) => serverLine(i))
  .join("")}<!----></g><!----></svg><!--]-->`;

/** The marks that a batch draws, with the focused ones last. */
export function expectedOrder(
  kind: string,
  n: number,
  mask: BatchInteractionMask | null,
  variant = 0,
): number[] {
  const all = range(n, (i) => i).filter((i) => kind !== "paths" || !isEmptyPath(i, variant));
  if (mask === null) return all;
  return [...all.filter((i) => !mask.isFocused(i)), ...all.filter((i) => mask.isFocused(i))];
}

/** Each kind of mark goes through all steps, first drawn without a mask and first drawn with one. */
export function paintOrderCases(): void {
  const starts = ["no mask", "a mask", "another mask"];
  const cases = Object.keys(batches).flatMap((kind) => starts.map((start) => ({ kind, start })));
  it.each(cases)("$kind: focused marks are last, first drawn with $start", async (test) => {
    const { kind, start } = test;
    const [first, ...rest] = steps.slice(steps.findIndex(([name]) => name === start));
    const props = ([, n, focusMask, variant]: Step) => ({
      batch: batches[kind](n, variant),
      theme,
      focusMask,
    });
    const { container, rerender } = render(BatchFocusHarness, props(first));
    expect(paintOrder(container)).toEqual(expectedOrder(kind, first[1], first[2]));
    const parts = container.querySelectorAll(".gg-batch > *").length;
    for (const step of rest) {
      const [name, n, mask, variant] = step;
      await rerender(props(step));
      expect(paintOrder(container), name).toEqual(expectedOrder(kind, n, mask, variant));
    }
    expect(container.querySelectorAll(".gg-batch > *")).toHaveLength(parts);
  });
}
