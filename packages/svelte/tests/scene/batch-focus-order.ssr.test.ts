import { describe, expect, it } from "vitest";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { renderSsrFixture } from "../helpers/ssr.js";
import { batches, every4th, expectedOrder, serverBody, theme } from "./batch-focus-order.cases.js";

const body = (kind: string, n: number) =>
  renderSsrFixture(BatchFocusHarness, { batch: batches[kind](n), theme, focusMask: every4th }).body;

describe("paint order of focused marks in HTML from the server", () => {
  it.each(Object.keys(batches))("%s: focused marks are last", (kind) => {
    const marks = [...body(kind, 12).matchAll(/(?:fill|stroke)="c(\d+)"/g)]
      .map(([, mark]) => Number(mark))
      .filter((mark, i, all) => mark !== all[i - 1]);
    expect(marks).toEqual(expectedOrder(kind, 12, every4th));
  });

  it("renders the HTML that the hydration test uses", () => {
    // A development build writes a hash of the HTML into its first comment.
    const html = body("segments", 5).replace(/ svelte-\w+/, "");
    expect(html.replace(/<!--[a-z\d]+-->/, "<!---->")).toBe(serverBody);
  });
});
