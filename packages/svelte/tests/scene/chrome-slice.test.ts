/** An update of the chrome keeps its elements, and shows the same as a new render. */
import { tick } from "svelte";
import { describe, expect, it } from "vitest";

import type { Scene } from "@ggts-sh/core";
import { aes, gg } from "@ggts-sh/spec";

import ChromeSlice from "../../src/lib/scene/ChromeSlice.svelte";
import SceneView from "../../src/lib/scene/SceneView.svelte";
import "../../src/lib/host-init.js";
import { hydrateSsrFixture } from "../helpers/hydration.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";

const sceneOf = (yMax: number, title = "Plot"): Scene =>
  modelFor(
    gg(
      [
        { x: 1, y: 0, cls: "a" },
        { x: 2, y: yMax, cls: "b" },
      ],
      aes({ x: "x", y: "y", color: "cls" }),
    )
      .geomPoint()
      .labs({ title })
      .spec(),
  ).scene;

const chromeOf = (container: Element): string[] =>
  [...container.querySelectorAll(".gg-axis, .gg-grid, .gg-legend, .gg-axis-title, .gg-title")].map(
    (el) => el.outerHTML.replaceAll(/[\w-]*gg-ramp/g, "gg-ramp"),
  );

describe("ChromeSlice", () => {
  it("writes the changed attributes and texts into the same elements", async () => {
    const view = render(SceneView, { scene: sceneOf(20) });
    const before = [...view.container.querySelectorAll(".gg-axis-y, .gg-axis-y text")];
    const next = sceneOf(21, "A & <b>");
    await view.rerender({ scene: next });
    const after = [...view.container.querySelectorAll(".gg-axis-y, .gg-axis-y text")];
    expect(after.length).toBe(before.length);
    for (const [i, el] of after.entries()) expect(el).toBe(before[i]);
    expect(chromeOf(view.container)).toEqual(
      chromeOf(render(SceneView, { scene: next }).container),
    );
  });

  it("shows the new chrome when the count of the ticks changes, and when it changes back", async () => {
    const [small, large] = [sceneOf(20), sceneOf(3)];
    const view = render(SceneView, { scene: small });
    const xLabel = view.container.querySelector(".gg-axis-x text");
    for (const scene of [large, small, large]) {
      await view.rerender({ scene });
      expect(chromeOf(view.container)).toEqual(chromeOf(render(SceneView, { scene }).container));
      expect(view.container.querySelector(".gg-axis-x text")).toBe(xLabel);
    }
  });

  it.each([
    ["keeps server HTML that is equal", "8", true],
    ["replaces server HTML that differs", "7", false],
  ])("%s to the HTML of the client", async (_, label, kept) => {
    const markup = `<g class="a"><text x="1">8</text><text>&lt;9&gt; &quot;a&quot;\u00A0b</text></g>`;
    const target = document.createElement("div");
    target.innerHTML = `<svg><!--[--><g><!--1a2b3c-->${markup.replace("8", label)}<!----></g><!--]--></svg>`;
    const fromServer = target.querySelector("text");
    const stop = hydrateSsrFixture(ChromeSlice, target.firstElementChild!, { markup });
    await tick();
    const text = [...target.querySelectorAll("svg > g text")].map((el) => el.textContent);
    expect(text).toEqual(["8", '<9> "a"\u00A0b']);
    expect(target.querySelector("text") === fromServer).toBe(kept);
    await stop();
  });
});
