import { flushSync } from "svelte";
import { fromStore, writable } from "svelte/store";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GeometryBatch } from "@ggts-sh/core";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { hydrateSsrFixture } from "../helpers/hydration.js";
import { render } from "../helpers/render.js";
import {
  batches,
  every4th,
  focus,
  markOf,
  paintOrder,
  range,
  serverBody,
  theme,
} from "./batch-focus-order.cases.js";

const marksOf = (root: Element) => [...root.querySelectorAll(".gg-batch > *")];

describe("first draw of a batch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("draws the marks as one text, not each mark on its own", () => {
    const clones = vi.spyOn(Node.prototype, "cloneNode");
    const imports = vi.spyOn(Document.prototype, "importNode");
    const attributes = vi.spyOn(Element.prototype, "setAttribute");
    const { container } = render(BatchFocusHarness, { batch: batches["points"](400), theme });
    expect(marksOf(container)).toHaveLength(400);
    const calls = [clones, imports, attributes].map((spy) => spy.mock.calls.length);
    expect(Math.max(...calls)).toBeLessThan(40);
  });

  it("changes only the attributes that differ", async () => {
    const { rerender } = render(BatchFocusHarness, { batch: batches["rects"](40), theme });
    const writes = vi.spyOn(Element.prototype, "setAttribute");
    const batch = batches["rects"](40);
    if (batch.kind === "rects") batch.rects[4 * 7] = 500;
    await rerender({ batch, theme });
    expect(writes.mock.calls).toEqual([["x", "500"]]);
  });

  it("keeps special characters in texts, colors, and names as they are", async () => {
    const text = `<b>"5" & 'x' &amp; <!-- --> </text>`;
    const special = (n: number): GeometryBatch => ({
      ...batches["labels"](n),
      texts: range(n, () => text),
      colors: range(n, () => `"<&>'`),
    });
    const { container, rerender } = render(BatchFocusHarness, { batch: special(2), theme });
    const check = (n: number) => {
      const texts = [...container.querySelectorAll("text")];
      expect(texts.map((element) => element.textContent)).toEqual(range(n, () => text));
      expect(texts.map((element) => element.getAttribute("fill"))).toEqual(range(n, () => `"<&>'`));
      expect(container.querySelector("b")).toBeNull();
    };
    check(2);
    await rerender({ batch: special(3), theme });
    check(3);
  });

  it("changes the kind of the batch", async () => {
    const { container, rerender } = render(BatchFocusHarness, {
      batch: batches["points"](9),
      theme,
    });
    for (const kind of ["rects", "labels", "segments", "paths", "points"]) {
      const batch = batches[kind](9);
      await rerender({ batch, theme });
      const fresh = render(BatchFocusHarness, { batch, theme }).container;
      const html = (root: Element) => marksOf(root).map((element) => attributesOf(element));
      expect(html(container), kind).toEqual(html(fresh));
      expect(container.querySelector("g")!.getAttribute("class")).toBe(
        fresh.querySelector("g")!.getAttribute("class"),
      );
    }
  });
});

const attributesOf = (element: Element) => ({
  tag: element.tagName,
  text: element.textContent,
  ...Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value])),
});

describe("HTML from the server that differs from the marks in the browser", () => {
  const mount = (html: string) => {
    const target = document.createElement("div");
    target.innerHTML = html;
    const elements = marksOf(target);
    const mask = writable<typeof every4th | null>(every4th);
    const current = fromStore(mask);
    const stop = hydrateSsrFixture(BatchFocusHarness, target, {
      batch: batches["segments"](5),
      theme,
      get focusMask() {
        return current.current;
      },
    });
    flushSync();
    return { target, elements, mask, stop };
  };
  const expected = () =>
    marksOf(
      render(BatchFocusHarness, { batch: batches["segments"](5), theme, focusMask: every4th })
        .container,
    ).map((element) => attributesOf(element));

  it.each([
    ["a different value", 'x1="8"', 'x1="7.99"'],
    ["one attribute more", 'x1="8"', 'x1="8" stroke-linecap="round"'],
    ["one attribute less", ' stroke-width="1"', ""],
    ["a different focus", ' opacity="0.25" data-gg-focused="false"', ' data-gg-focused="true"'],
  ])("corrects %s and keeps the elements", async (_, from, to) => {
    const { target, elements, stop } = mount(serverBody.replace(from, to));
    expect(marksOf(target).map((element) => attributesOf(element))).toEqual(expected());
    expect(marksOf(target)).toEqual(elements);
    await stop();
  });

  it.each([
    ["one mark less", (html: string) => html.replace(/<line x1="8".*?<\/line>/, "")],
    ["another kind of mark", (html: string) => html.replaceAll("line", "path")],
  ])("draws the marks again for %s", async (_, change) => {
    const { target, mask, stop } = mount(change(serverBody));
    expect(marksOf(target).map((element) => attributesOf(element))).toEqual(expected());
    flushSync(() => {
      mask.set(focus((i) => i === 2));
    });
    expect(paintOrder(target)).toEqual([0, 1, 3, 4, 2]);
    expect(markOf(marksOf(target)[0])).toBe(0);
    await stop();
  });
});
