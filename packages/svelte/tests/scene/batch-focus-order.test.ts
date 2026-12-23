import { flushSync } from "svelte";
import { fromStore, writable } from "svelte/store";
import { describe, expect, it, vi } from "vitest";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { hydrateSsrFixture } from "../helpers/hydration.js";
import { render } from "../helpers/render.js";
import {
  batches,
  every4th,
  focus,
  markOf,
  paintOrder,
  paintOrderCases,
  range,
  serverBody,
  theme,
} from "./batch-focus-order.cases.js";

describe("paint order of focused marks", () => {
  paintOrderCases();

  it("keeps the elements and their order when it hydrates HTML from the server", async () => {
    const target = document.createElement("div");
    target.innerHTML = serverBody;
    const elements = [...target.querySelectorAll(".gg-batch > *")];
    const mask = writable<typeof every4th | null>(every4th);
    const current = fromStore(mask);
    const stop = hydrateSsrFixture(BatchFocusHarness, target, {
      batch: batches["segments"](5),
      theme,
      get focusMask() {
        return current.current;
      },
    });
    const show = (next: typeof every4th | null) => {
      flushSync(() => {
        mask.set(next);
      });
      return paintOrder(target);
    };
    expect(paintOrder(target)).toEqual([1, 2, 3, 0, 4]);
    expect([...target.querySelectorAll(".gg-batch > *")]).toEqual(elements);
    expect(show(focus((i) => i === 2))).toEqual([0, 1, 3, 4, 2]);
    expect(show(every4th)).toEqual([1, 2, 3, 0, 4]);
    expect(show(null)).toEqual([0, 1, 2, 3, 4]);
    expect(new Set(target.querySelectorAll(".gg-batch > *"))).toEqual(new Set(elements));
    await stop();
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

  it.each([
    ["without a mask", null],
    ["with a mask", every4th],
  ])("does work in proportion to the marks, first drawn %s", async (_, first) => {
    const n = 400;
    const batch = batches["points"](n);
    const { container, rerender } = render(BatchFocusHarness, { batch, theme, focusMask: first });
    // Svelte adds each element that it walks over to a set when it looks for a moved one.
    const walked = vi.spyOn(Set.prototype, "add");
    await rerender({ batch, theme, focusMask: focus((i) => i % 4 === 1) });
    await rerender({ batch, theme, focusMask: every4th });
    await rerender({ batch: batches["points"](n), theme, focusMask: every4th });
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
