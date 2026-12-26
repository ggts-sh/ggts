// This page enforces Trusted Types, so plain strings assigned to innerHTML throw.
import { beforeAll, describe, expect, it, vi } from "vitest";

import { runPipeline } from "@ggts-sh/core";
import { aes, fillPaintLinear, fillPaintRadial, gg, glow } from "@ggts-sh/spec";

import SceneView from "../../src/lib/scene/SceneView.svelte";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";

const { trustedTypes } = globalThis as { trustedTypes?: { createPolicy(name: string): unknown } };
const SIZE = { width: 320, height: 200 } as const;

const baseData = { x: [1, 2, 3], lo: [1, 2, 1.5], hi: [3, 4, 3.5] };
const baseAes = aes({ x: "x", ymin: "lo", ymax: "hi" });

const linearScene = () =>
  runPipeline(
    gg(baseData, baseAes)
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
    SIZE,
  ).scene;

const radialScene = () =>
  runPipeline(
    gg(baseData, baseAes)
      .geomRibbon({
        fillPaint: fillPaintRadial({
          cx: 0.5,
          cy: 0.5,
          r: 0.5,
          stops: [
            { offset: 0, color: "#ff0000" },
            { offset: 1, color: "#0000ff" },
          ],
          fallback: "#880088",
        }),
      })
      .spec(),
    SIZE,
  ).scene;

const plainScene = () => runPipeline(gg(baseData, baseAes).geomRibbon().spec(), SIZE).scene;

describe.runIf(trustedTypes !== undefined)("paint defs under Trusted Types", () => {
  beforeAll(() => {
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  });

  it("mounts and updates gradient/glow defs via DOM nodes when the policy is refused", async () => {
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    const view = render(SceneView, { scene: linearScene() });
    expect(refused).toHaveBeenCalled();
    const defs = () => view.container.querySelector("svg.gg-plot > defs")!;
    expect(defs().querySelectorAll("clipPath")).toHaveLength(1);
    expect(defs().querySelectorAll("linearGradient")).toHaveLength(1);
    expect(defs().querySelectorAll("filter")).toHaveLength(1);
    expect(view.container.querySelector("g.gg-areas")?.getAttribute("filter")).toMatch(/^url\(#/);
    expect(view.container.querySelector("g.gg-areas path")?.getAttribute("fill")).toMatch(
      /^url\(#/,
    );

    await view.rerender({ scene: radialScene() });
    expect(defs().querySelectorAll("linearGradient")).toHaveLength(0);
    expect(defs().querySelectorAll("radialGradient")).toHaveLength(1);
    expect(defs().querySelectorAll("filter")).toHaveLength(0);

    await view.rerender({ scene: plainScene() });
    expect(defs().querySelectorAll("clipPath")).toHaveLength(1);
    expect(defs().querySelectorAll("linearGradient, radialGradient, filter")).toHaveLength(0);
    refused.mockRestore();
  });

  it("updates paint defs cleanly when the policy is allowed", async () => {
    const view = render(SceneView, { scene: plainScene() });
    const defs = () => view.container.querySelector("svg.gg-plot > defs")!;
    expect(defs().querySelectorAll("linearGradient, radialGradient, filter")).toHaveLength(0);

    await view.rerender({ scene: linearScene() });
    expect(defs().querySelectorAll("linearGradient")).toHaveLength(1);
    expect(defs().querySelectorAll("filter")).toHaveLength(1);

    await view.rerender({ scene: plainScene() });
    expect(defs().querySelectorAll("linearGradient, radialGradient, filter")).toHaveLength(0);
  });
});
