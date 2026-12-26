// This page enforces Trusted Types, so plain strings assigned to innerHTML throw.
import { beforeAll, describe, expect, it, vi } from "vitest";

import { aes, fillPaintLinear, gg, glow } from "@ggts-sh/spec";

import SceneView from "../../src/lib/scene/SceneView.svelte";
import "../../src/lib/host-init.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";

const { trustedTypes } = globalThis as { trustedTypes?: { createPolicy(name: string): unknown } };

const paintedScene = () =>
  modelFor(
    gg({ x: [1, 2, 3], lo: [1, 2, 1.5], hi: [3, 4, 3.5] }, aes({ x: "x", ymin: "lo", ymax: "hi" }))
      .geomRibbon({
        fillPaint: fillPaintLinear({
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: "#1f77b4" },
            { offset: 1, color: "#ff7f0e" },
          ],
          fallback: "#1f77b4",
        }),
        glow: glow({ color: "#00aaff", radius: 4, opacity: 0.5 }),
      })
      .spec(),
  ).scene;

describe.runIf(trustedTypes !== undefined)("paint defs under Trusted Types", () => {
  beforeAll(() => {
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  });

  it("populates gradient and glow defs via DOM nodes when the policy is refused", () => {
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    const scene = paintedScene();
    const { container } = render(SceneView, { scene });
    expect(refused).toHaveBeenCalled();
    refused.mockRestore();

    const defs = container.querySelector("svg.gg-plot > defs")!;
    expect(defs.querySelectorAll("clipPath")).toHaveLength(1);
    expect(defs.querySelectorAll("linearGradient")).toHaveLength(1);
    expect(defs.querySelectorAll("filter")).toHaveLength(1);
    expect(container.querySelector("g.gg-areas")?.getAttribute("filter")).toMatch(/^url\(#/);
    expect(container.querySelector("g.gg-areas path")?.getAttribute("fill")).toMatch(/^url\(#/);
  });
});
