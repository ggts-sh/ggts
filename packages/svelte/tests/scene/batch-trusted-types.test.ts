// This page enforces Trusted Types, thus a plain text as HTML throws. The policy holds for the
// whole page, so these tests have their own file.
import { beforeAll, describe, expect, it, vi } from "vitest";

import BatchFocusHarness from "../fixtures/BatchFocusHarness.svelte";
import { render } from "../helpers/render.js";
import { batches, paintOrder, range, theme } from "./batch-focus-order.cases.js";

const { trustedTypes } = globalThis as { trustedTypes?: { createPolicy(name: string): unknown } };

describe.runIf(trustedTypes !== undefined)("a page that enforces Trusted Types", () => {
  beforeAll(() => {
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  });

  const draw = () =>
    paintOrder(render(BatchFocusHarness, { batch: batches["points"](9), theme }).container);

  it("draws the marks", () => {
    expect(() => {
      document.createElement("div").innerHTML = "<b></b>";
    }).toThrow(TypeError);
    // The page refuses the policy: draw each mark without HTML.
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    expect(draw()).toEqual(range(9, (i) => i));
    expect(refused).toHaveBeenCalled();
    refused.mockRestore();
    expect(draw()).toEqual(range(9, (i) => i));
  });
});
