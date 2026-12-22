/**
 * The tooltip stays visible and moves smoothly while the pointer moves: no gap
 * between bars hides it, it follows the pointer and not the mark, and only the
 * viewport limits it.
 */
import { describe, expect, it } from "vitest";

import type { RenderModel } from "@ggts-sh/core";
import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import { requireModel } from "./interaction-harness.js";

const usage = [
  { day: "Mon", tokens: 90 },
  { day: "Tue", tokens: 10 },
  { day: "Wed", tokens: 60 },
];
const jagged = Array.from({ length: 21 }, (_, x) => ({ x, tokens: (x * 37) % 100 }));
const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });

function mount(geom: "col" | "line", width = 240) {
  let model: RenderModel | null = null;
  const { container } = render(GGPlot, {
    data: geom === "col" ? usage : jagged,
    aes: { x: geom === "col" ? "day" : "x", y: "tokens" },
    layers: [{ geom }],
    inspect: true,
    onrender: (next: RenderModel) => (model = next),
    width,
    height: 200,
  });
  const capture = container.querySelector<HTMLElement>(".gg-capture")!;
  const move = async (x: number, y: number) => {
    const rect = capture.getBoundingClientRect();
    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: rect.left + x,
        clientY: rect.top + y,
        bubbles: true,
      }),
    );
    await frame();
  };
  const card = () => container.querySelector<HTMLElement>(".gg-tooltip");
  const offset = (x: number, y: number) => {
    const plot = capture.getBoundingClientRect();
    const rect = card()!.getBoundingClientRect();
    return { x: rect.left - plot.left - x, y: rect.top - plot.top - y };
  };
  return { container, capture, panel: requireModel(model).scene.panels[0], move, card, offset };
}

describe("tooltip stability", () => {
  it("passes from bar to bar without a gap, above the short bars too", async () => {
    const { panel, move, card } = mount("col");
    const seen: string[] = [];
    let first: HTMLElement | null = null;
    for (let x = panel.x + 2; x < panel.x + panel.width; x += 6) {
      await move(x, panel.y + 4);
      first ??= card();
      expect(card()).toBe(first);
      const day = /Mon|Tue|Wed/.exec(card()!.textContent)![0];
      if (seen.at(-1) !== day) seen.push(day);
    }
    expect(seen).toEqual(["Mon", "Tue", "Wed"]);
  });

  it("follows the pointer along one bar", async () => {
    const { panel, move, offset } = mount("col");
    const x = panel.x + panel.width / 6;
    for (const y of [panel.y + 120, panel.y + 80, panel.y + 40]) {
      await move(x, y);
      expect(offset(x, y).x).toBeCloseTo(10, 0);
      expect(offset(x, y).y).toBeCloseTo(10, 0);
    }
  });

  it("does not jump with the marks of a jagged line", async () => {
    const { panel, move, offset } = mount("line");
    const y = panel.y + 60;
    for (let x = panel.x + 2; x < panel.x + panel.width; x += 20) {
      await move(x, y);
      expect(Math.abs(offset(x, y).y - 10)).toBeLessThan(1);
    }
  });

  it("extends past a small chart and past a container that clips", async () => {
    const { container, capture, panel, move, card } = mount("col", 130);
    container.style.cssText = "width:130px;height:200px;overflow:hidden";
    await move(panel.x + panel.width - 4, panel.y + 60);
    const rect = card()!.getBoundingClientRect();
    expect(rect.right).toBeGreaterThan(capture.getBoundingClientRect().right);
    expect(card()!.matches(":popover-open")).toBe(true);
  });

  it("keeps a pinned card with its mark when the page scrolls or the plot moves", async () => {
    // A plot below 480px docks its pinned card under the plot.
    const { container, capture, panel, move, card, offset } = mount("col", 500);
    container.style.paddingBottom = "3000px";
    const at = [panel.x + 20, panel.y + 100] as const;
    await move(...at);
    capture.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await until(() => card()!.classList.contains("gg-tooltip-pinned"));
    await move(at[0], at[1] - 40);
    expect(offset(...at).y).toBeCloseTo(10, 0);
    window.scrollTo(0, 50);
    await frame();
    expect(offset(...at).y).toBeCloseTo(10, 0);
    window.scrollTo(0, 0);
    container.style.transform = "translate(-30px, 20px)";
    await frame();
    expect(offset(...at).x).toBeCloseTo(10, 0);
    expect(offset(...at).y).toBeCloseTo(10, 0);
  });

  it("closes a pinned card on the second tap", async () => {
    const { capture, panel, card } = mount("col");
    const rect = capture.getBoundingClientRect();
    const tap = async () => {
      for (const type of ["pointerdown", "pointerup"])
        capture.dispatchEvent(
          new PointerEvent(type, {
            pointerType: "touch",
            clientX: rect.left + panel.x + 10,
            clientY: rect.top + panel.y + 60,
            bubbles: true,
          }),
        );
      await frame();
    };
    await tap();
    expect(card()?.classList.contains("gg-tooltip-pinned")).toBe(true);
    await tap();
    expect(card()).toBeNull();
  });

  it("puts the card beside the mark for the keyboard", async () => {
    const { capture, panel, move, card, offset } = mount("col");
    await move(panel.x + 5, panel.y + 5);
    capture.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await until(() => card()!.textContent.includes("Tue"));
    await frame();
    // The mark is the top of the shortest bar, far below the pointer.
    expect(offset(panel.x + 5, panel.y + 5).y).toBeGreaterThan(30);
  });
});
