import { fromPartial } from "@total-typescript/shoehorn";
import { describe, expect, it, vi } from "vitest";

import type { BatchInteractionMask, GeometryBatch, ThemeTokens } from "@ggts-sh/core";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { render } from "../helpers/render.js";

const theme = fromPartial<ThemeTokens>({
  ink: "#111111",
  accent: "#3366ff",
  paper: "#ffffff",
  interactionMuted: 0.25,
  fontFamily: "sans-serif",
});

const focus = (isFocused: (index: number) => boolean): BatchInteractionMask =>
  fromPartial({ isFocused });

const range = <T>(n: number, value: (index: number) => T) =>
  Array.from({ length: n }, (_, i) => value(i));
const base = { layerIndex: 0, panelIndex: 0, alpha: 1 };
const pairs = (n: number) => Float32Array.from(range(n * 2, (i) => i));
const rowIndex = (n: number) => Uint32Array.from(range(n, (i) => i));

/** Batches of n marks. Mark i has the color "c<i>", also on each part of a label. */
const batches: Record<string, (n: number) => GeometryBatch> = {
  points: (n) => ({
    ...base,
    kind: "points",
    positions: pairs(n),
    rowIndex: rowIndex(n),
    size: 3,
    shape: "circle",
    shapes: range(n, (i) => (["circle", "square", "triangle", "cross"] as const)[i % 4]),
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
  paths: (n) => ({
    ...base,
    kind: "paths",
    positions: pairs(n * 2),
    rowIndex: rowIndex(n * 2),
    pathOffsets: Uint32Array.from(range(n + 1, (i) => i * 2)),
    strokes: range(n, (i) => `c${i}`),
    linewidth: 1,
    curve: "linear",
  }),
  labels: (n) => ({
    ...base,
    kind: "glyphs",
    positions: Float32Array.from(range(n * 2, (i) => i * 10)),
    // Every second label is away from its anchor, so it has a leader line.
    repelAnchors: Float32Array.from(range(n * 2, (i) => i * 10 + (i % 4 === 0 ? 5 : 0))),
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

const markOf = (element: Element) =>
  Number(
    [element.getAttribute("fill"), element.getAttribute("stroke")]
      .find((color) => color?.startsWith("c") === true)!
      .slice(1),
  );
/** The marks in paint order; the parts of one label count once. */
const paintOrder = (container: HTMLElement) =>
  [...container.querySelectorAll(".gg-batch > *")]
    .map((element) => markOf(element))
    .filter((mark, i, all) => mark !== all[i - 1]);

const every4th = focus((i) => i % 4 === 0);
const steps: [name: string, n: number, mask: BatchInteractionMask | null][] = [
  ["no mask", 12, null],
  ["a mask", 12, every4th],
  ["another mask", 12, focus((i) => i % 4 === 1)],
  ["the same mask on more marks", 17, focus((i) => i % 4 === 1)],
  ["the same mask on fewer marks", 6, focus((i) => i % 4 === 1)],
  ["most marks focused", 12, focus((i) => i % 4 !== 0)],
  ["only the last mark focused", 12, focus((i) => i === 11)],
  ["all marks focused", 12, focus(() => true)],
  ["no mark focused", 12, focus(() => false)],
  ["no mask again", 12, null],
];

describe("paint order of focused marks", () => {
  it.each(Object.keys(batches))("%s: focused marks are last through each change", async (kind) => {
    const props = { batch: batches[kind](12), theme, focusMask: null };
    const { container, rerender } = render(BatchFocusHarness, props);
    const parts = container.querySelectorAll(".gg-batch > *").length;
    for (const [name, n, mask] of steps) {
      await rerender({ batch: batches[kind](n), theme, focusMask: mask });
      const all = range(n, (i) => i);
      const expected =
        mask === null
          ? all
          : [...all.filter((i) => !mask.isFocused(i)), ...all.filter((i) => mask.isFocused(i))];
      expect(paintOrder(container), name).toEqual(expected);
    }
    expect(container.querySelectorAll(".gg-batch > *")).toHaveLength(parts);
  });

  it("keeps the element of each mark, so that its opacity can ease", async () => {
    const batch = batches["points"](12);
    const { container, rerender } = render(BatchFocusHarness, { batch, theme, focusMask: null });
    const elements = () =>
      new Map([...container.querySelectorAll(".gg-batch > *")].map((el) => [markOf(el), el]));
    const before = elements();
    await rerender({ batch, theme, focusMask: every4th });
    await rerender({ batch, theme, focusMask: focus((i) => i % 4 === 1) });
    expect(elements().size).toBe(12);
    for (const [mark, element] of elements()) expect(element).toBe(before.get(mark));
  });

  it("does work in proportion to the marks when the focus moves", async () => {
    const n = 400;
    const batch = batches["points"](n);
    const { container, rerender } = render(BatchFocusHarness, {
      batch,
      theme,
      focusMask: every4th,
    });
    // Svelte adds each element that it walks over to a set when it looks for a moved one.
    const walked = vi.spyOn(Set.prototype, "add");
    await rerender({ batch, theme, focusMask: focus((i) => i % 4 === 1) });
    await rerender({ batch, theme, focusMask: null });
    const walks = walked.mock.calls.length;
    walked.mockRestore();
    expect(paintOrder(container)).toEqual(range(n, (i) => i));
    expect(walks).toBeLessThan(n * 10);
  });
});
