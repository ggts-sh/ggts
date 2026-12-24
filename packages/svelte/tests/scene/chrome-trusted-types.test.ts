// This page enforces Trusted Types, thus a plain text as HTML throws. The policy holds for the
// whole page, so these tests have their own file.
import { beforeAll, describe, expect, it, vi } from "vitest";

import { aes, gg } from "@ggts-sh/spec";

import SceneView from "../../src/lib/scene/SceneView.svelte";
import "../../src/lib/host-init.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";

const { trustedTypes } = globalThis as { trustedTypes?: { createPolicy(name: string): unknown } };

const sceneOf = (yMax: number) =>
  modelFor(
    gg(
      [
        { x: 1, y: 0, cls: "a" },
        { x: 2, y: yMax, cls: "b" },
      ],
      aes({ x: "x", y: "y", color: "cls" }),
    )
      .geomPoint()
      .labs({ title: "A & <b>" })
      .spec(),
  ).scene;

describe.runIf(trustedTypes !== undefined)("a page that enforces Trusted Types", () => {
  beforeAll(() => {
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  });

  const drawAndUpdate = async () => {
    const view = render(SceneView, { scene: sceneOf(20) });
    const labels = () =>
      [...view.container.querySelectorAll(".gg-axis-y text")].map((text) => text.textContent);
    const first = labels();
    const box = view.container.querySelector<SVGGElement>(".gg-axis-y")!.getBBox();
    await view.rerender({ scene: sceneOf(3) });
    return { first, second: labels(), width: box.width, text: view.container.textContent };
  };

  it("draws and updates the axes, the legend, and the title", async () => {
    // The page refuses the policy: draw the chrome without HTML.
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    const without = await drawAndUpdate();
    expect(refused).toHaveBeenCalled();
    refused.mockRestore();
    expect(without.first).toContain("20");
    expect(without.second).toContain("3");
    expect(without.width).toBeGreaterThan(0);
    expect(without.text).toContain("A & <b>");
    expect(await drawAndUpdate()).toEqual(without);
  });
});
