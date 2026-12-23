import { describe, expect, it, vi } from "vitest";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { render } from "../helpers/render.js";
import {
  batches,
  every4th,
  focus,
  markOf,
  paintOrder,
  paintOrderCases,
  range,
  theme,
} from "./batch-focus-order.cases.js";

describe("paint order of focused marks", () => {
  paintOrderCases();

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

  it("moves only the marks whose focus changed", async () => {
    const batch = batches["points"](40);
    const { container, rerender } = render(BatchFocusHarness, {
      batch,
      theme,
      focusMask: every4th,
    });
    const moves = vi.spyOn(Node.prototype, "insertBefore");
    const appends = vi.spyOn(Element.prototype, "append");
    // As when the pointer rests on mark 5, and then on mark 22, while a legend entry has the focus.
    await rerender({ batch, theme, focusMask: focus((i) => i % 4 === 0 || i === 5) });
    expect(paintOrder(container).slice(-11)).toEqual([0, 4, 5, 8, 12, 16, 20, 24, 28, 32, 36]);
    await rerender({ batch, theme, focusMask: focus((i) => i % 4 === 0 || i === 22) });
    expect(paintOrder(container).slice(-11)).toEqual([0, 4, 8, 12, 16, 20, 22, 24, 28, 32, 36]);
    expect(paintOrder(container).slice(0, 5)).toEqual([1, 2, 3, 5, 6]);
    const moved = moves.mock.calls.length + appends.mock.calls.length;
    moves.mockRestore();
    appends.mockRestore();
    expect(moved).toBe(3);
  });
});
