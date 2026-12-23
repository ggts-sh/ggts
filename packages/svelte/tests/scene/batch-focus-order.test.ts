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
});
