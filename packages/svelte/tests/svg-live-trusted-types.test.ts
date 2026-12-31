// Browser tests for @ggts-sh/core/svg-live under Trusted Types, SSR adopt(),
// minimal-move focus-order raising, boxed glyph alpha toggles, and letterbox gutters.
import { beforeAll, describe, expect, test, vi } from "vitest";

import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import { runScene, sceneToSVGString, type Scene } from "@ggts-sh/core/headless";
import { registerBasicGlyphs, registerBasicPoints } from "@ggts-sh/core/headless/register";
import { createElements, mountSceneSvg } from "@ggts-sh/core/svg-live";

import { freshContainer } from "./helpers/svg-live.js";

const { trustedTypes } = globalThis as {
  trustedTypes?: { createPolicy(name: string, rules: unknown): unknown };
};

beforeAll(() => {
  registerBasicPoints();
  registerBasicGlyphs();
  if (trustedTypes !== undefined) {
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  }
});

function scatterScene(n: number, bump = 0): Scene {
  return runScene(
    {
      data: {
        columns: {
          x: Array.from({ length: n }, (_, i) => i),
          y: Array.from({ length: n }, (_, i) => ((i * 7) % 19) + bump),
        },
      },
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
    },
    { width: 400, height: 300 },
  );
}

function fixedAspectScene(width: number, height: number): Scene {
  return runScene(
    {
      data: { columns: { x: [0, 10], y: [0, 5] } },
      aes: { x: "x", y: "y" },
      coord: { type: "fixed", ratio: 1 },
      layers: [{ geom: "point" }],
    },
    { width, height },
  );
}

function boxedLabelScene(alpha: number): Scene {
  return runScene(
    {
      data: { columns: { x: [1, 2], y: [2, 3], label: ["A", "B"] } },
      aes: { x: "x", y: "y", label: "label" },
      layers: [{ geom: "label", params: { alpha } }],
    },
    { width: 400, height: 300 },
  );
}

const maskOf = (predicate: (index: number) => boolean, count: number): BatchInteractionMask => ({
  primitiveCount: count,
  focusedCount: Array.from({ length: count }, (_, i) => i).filter((i) => predicate(i)).length,
  isFocused: predicate,
});

describe("svg-live Trusted Types, adoption, focus raising, and drift fixes", () => {
  test.runIf(trustedTypes !== undefined)(
    "mounts, updates, and remounts under Trusted Types",
    () => {
      expect(() => {
        document.createElement("div").innerHTML = "<b></b>";
      }).toThrow(TypeError);
      const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
        throw new TypeError("not in the list of allowed policies");
      });
      const container = freshContainer();
      try {
        const live = mountSceneSvg(container, scatterScene(12));
        const before = live.svg;
        expect(before.querySelectorAll(".gg-points circle")).toHaveLength(12);
        live.update(scatterScene(12, 3));
        expect(live.svg).toBe(before);
        live.update(scatterScene(16, 1));
        expect(live.svg).not.toBe(before);
        expect(live.svg.querySelectorAll(".gg-points circle")).toHaveLength(16);
        live.destroy();
      } finally {
        refused.mockRestore();
        container.remove();
      }
    },
  );

  test("adopts matching SSR SVG nodes and replaces only the rejected SVG when incompatible", () => {
    const container = freshContainer();
    const scene = scatterScene(8);
    const ssr = createElements(sceneToSVGString(scene, { idPrefix: "ssr" })).firstElementChild!;
    container.append(ssr);
    const ssrCircles = [...ssr.querySelectorAll(".gg-points circle")];

    const adopted = mountSceneSvg(container, scene, { idPrefix: "ssr", adopt: true });
    expect(adopted.svg).toBe(ssr);
    expect([...adopted.svg.querySelectorAll(".gg-points circle")]).toEqual(ssrCircles);
    adopted.destroy();

    const sibling = document.createElement("span");
    const wrongSize = runScene(
      {
        data: {
          columns: {
            x: Array.from({ length: 8 }, (_, i) => i),
            y: Array.from({ length: 8 }, (_, i) => (i * 7) % 19),
          },
        },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "point" }],
      },
      { width: 320, height: 240 },
    );
    const mismatch = createElements(
      sceneToSVGString(wrongSize, { idPrefix: "ssr" }),
    ).firstElementChild!;
    container.append(mismatch, sibling);
    const rebuilt = mountSceneSvg(container, scene, { idPrefix: "ssr", adopt: true });
    expect(rebuilt.svg).not.toBe(mismatch);
    expect(rebuilt.svg.getAttribute("width")).toBe("400");
    expect(container.contains(sibling)).toBe(true);
    rebuilt.destroy();
    container.remove();
  });

  test("preserves datum-to-node mapping when live.update runs while marks are focus-raised", () => {
    const container = freshContainer();
    const n = 6;
    const first = scatterScene(n, 0);
    const second = scatterScene(n, 5);
    const live = mountSceneSvg(container, first);
    const freshSecond = createElements(sceneToSVGString(second)).firstElementChild!;
    const expectedYs = [...freshSecond.querySelectorAll(".gg-points circle")].map((el) =>
      el.getAttribute("cy"),
    );
    const mask = maskOf((i) => i === 1, n);
    live.applyMasks([mask]);
    live.update(second, [mask]);
    const raised = [...live.svg.querySelectorAll<SVGElement>(".gg-points circle")];
    expect(raised.at(-1)?.dataset["ggFocused"]).toBe("true");
    expect(raised.at(-1)?.getAttribute("cy")).toBe(expectedYs[1]);
    live.update(second);
    const cleared = [...live.svg.querySelectorAll(".gg-points circle")];
    expect(cleared.map((el) => el.getAttribute("cy"))).toEqual(expectedYs);
    expect(live.svg.querySelectorAll("[data-gg-focused]")).toHaveLength(0);
    live.destroy();
    container.remove();
  });

  test("raises focused marks with minimal DOM moves and restores data order on clear", () => {
    const container = freshContainer();
    const n = 20;
    const live = mountSceneSvg(container, scatterScene(n));
    const initial = [...live.svg.querySelectorAll(".gg-points circle")];
    const moves = vi.spyOn(Node.prototype, "insertBefore");
    try {
      live.applyMasks([maskOf((i) => i % 4 === 0, n)]);
      moves.mockClear();
      live.applyMasks([maskOf((i) => i % 4 === 0 || i === 5, n)]);
      expect(moves).toHaveBeenCalledTimes(1);
      // 14 unfocused + 6 focused [0, 4, 5, 8, 12, 16] → 5 at 16, 16 at 19.
      expect(live.svg.querySelectorAll(".gg-points circle")[19]).toBe(initial[16]);
      expect(live.svg.querySelectorAll(".gg-points circle")[16]).toBe(initial[5]);

      moves.mockClear();
      live.applyMasks([maskOf((i) => i % 4 === 0 || i === 10, n)]);
      expect(moves).toHaveBeenCalledTimes(2);
      const after = [...live.svg.querySelectorAll(".gg-points circle")];
      // 14 unfocused [1, 2, 3, 5, 6, ...] + 6 focused [0, 4, 8, 10, 12, 16] → 5 at 3, 10 at 17.
      expect(after[17]).toBe(initial[10]);
      expect(after[3]).toBe(initial[5]);

      live.applyMasks([]);
      expect([...live.svg.querySelectorAll(".gg-points circle")]).toEqual(initial);
      expect(live.svg.querySelectorAll("[data-gg-focused]")).toHaveLength(0);
    } finally {
      moves.mockRestore();
      live.destroy();
      container.remove();
    }
  });

  test("toggles boxed glyph group alpha without replacing text nodes and patches letterbox gutters", () => {
    const container = freshContainer();
    const live = mountSceneSvg(container, boxedLabelScene(1));
    const texts = [...live.svg.querySelectorAll(".gg-glyphs > text")];
    live.update(boxedLabelScene(0.5));
    expect([...live.svg.querySelectorAll(".gg-glyphs > text")]).toEqual(texts);
    expect(live.svg.querySelector(".gg-glyphs")?.getAttribute("opacity")).toBe("0.5");
    live.update(boxedLabelScene(1));
    expect([...live.svg.querySelectorAll(".gg-glyphs > text")]).toEqual(texts);
    expect(live.svg.querySelector(".gg-glyphs")?.getAttribute("opacity")).toBeNull();
    live.destroy();

    const fixed = mountSceneSvg(container, fixedAspectScene(400, 300));
    const fresh = createElements(sceneToSVGString(fixedAspectScene(400, 300))).firstElementChild!;
    expect(fixed.svg.isEqualNode(fresh)).toBe(true);
    fixed.update(fixedAspectScene(500, 300));
    const freshWide = createElements(
      sceneToSVGString(fixedAspectScene(500, 300)),
    ).firstElementChild!;
    expect(fixed.svg.isEqualNode(freshWide)).toBe(true);
    fixed.destroy();
    container.remove();
  });
});
