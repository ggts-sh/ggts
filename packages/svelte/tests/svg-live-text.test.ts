/** Updates of text and label marks through the live SVG patcher, in a real browser. */
import { beforeAll, expect, test } from "vitest";

import { runScene, type Scene } from "@ggts-sh/core/headless";
import {
  registerBandGuide,
  registerBasicGlyphs,
  registerBasicPoints,
  registerRepel,
} from "@ggts-sh/core/headless/register";
import { mountSceneSvg } from "@ggts-sh/core/svg-live";

import { freshContainer, freshSvg, observedWrites } from "./helpers/svg-live.js";

beforeAll(() => {
  registerBandGuide();
  registerBasicPoints();
  registerBasicGlyphs();
  registerRepel();
});

const labelScene = (shift: number, layer: Record<string, unknown>, bump = 0): Scene => {
  const at = (values: number[], by: number) => values.map((v) => v + by);
  const x = [1, 3, 5, 7];
  const y = [2, 8, 4, 6];
  return runScene(
    {
      data: { columns: { x: at(x, bump), y } },
      aes: { x: "x", y: "y" },
      scales: { x: { domain: [0, 10] }, y: { domain: [0, 10] } },
      layers: [
        { geom: "point" },
        {
          geom: "text",
          data: { columns: { x: at(x, shift), y, name: ["a", "b & c", "<d>", `e${shift}`] } },
          aes: { label: "name" },
          ...layer,
        },
      ],
    },
    { width: 800, height: 500 },
  );
};
const plain = { params: { size: 12 } };
const boxed = { geom: "label" };

/** The scene with a color, a size, and an alpha for each text. */
const mappedStyle = (scene: Scene): Scene => ({
  ...scene,
  batches: scene.batches.map((batch) =>
    batch.kind === "glyphs"
      ? {
          ...batch,
          colors: ["#111", "#222", "#333", "#444"],
          sizes: Float32Array.of(9, 10, 11, 12.5),
          alphas: Float32Array.of(1, 0.5, 0.25, 1),
        }
      : batch,
  ),
});

test.each([
  ["text", plain],
  ["label", boxed],
])("%s marks that do not change stay as they are", (_, layer) => {
  const container = freshContainer();
  const live = mountSceneSvg(container, labelScene(0, layer));
  const group = live.svg.querySelector(".gg-glyphs")!;
  const next = labelScene(0, layer, 0.5);
  const writes = observedWrites(group, () => {
    live.update(next);
  });
  expect(writes).toBe(0);
  expect(live.svg.querySelector(".gg-glyphs")).toBe(group);
  expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
  live.destroy();
  container.remove();
});

test("text marks keep their elements when place, text, or style changes", () => {
  const container = freshContainer();
  const live = mountSceneSvg(container, labelScene(0, plain));
  const texts = [...live.svg.querySelectorAll(".gg-glyphs > text")];
  const halo = { size: 12, halo: true, haloWidth: 2 };
  for (const next of [
    labelScene(0.5, plain),
    labelScene(0.5, { params: { size: 15, hjust: 0, alpha: 0.4, color: "#c00" } }),
    labelScene(1, { params: halo }),
    labelScene(1, { params: { ...halo, haloColor: "#ff0" } }),
    mappedStyle(labelScene(1, plain)),
    labelScene(0, plain),
  ]) {
    live.update(next);
    expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
    const now = live.svg.querySelectorAll(".gg-glyphs > text");
    expect(texts.map((text, i) => text === now[i])).toEqual([true, true, true, true]);
  }
  live.destroy();
  container.remove();
});

test("boxed labels keep their elements when place, text, or color changes", () => {
  const container = freshContainer();
  const live = mountSceneSvg(container, labelScene(0, boxed));
  const marks = [...live.svg.querySelectorAll(".gg-glyphs > *")];
  expect(marks.map((mark) => mark.tagName).join(" ")).toBe(
    "rect text rect text rect text rect text",
  );
  const changedText = labelScene(0.5, boxed);
  for (const batch of changedText.batches)
    if (batch.kind === "glyphs") batch.texts[0] = `"q" & <r>`;
  for (const next of [
    labelScene(0.5, boxed),
    changedText,
    labelScene(1, { ...boxed, params: { fill: "#eee", color: "#c00", size: 15 } }),
  ]) {
    live.update(next);
    expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
    const now = live.svg.querySelectorAll(".gg-glyphs > *");
    expect(marks.every((mark, i) => mark === now[i])).toBe(true);
  }
  live.destroy();
  container.remove();
});

test("leader lines move with their labels, appear, and disappear", () => {
  // Two labels share x = 5: the second one moves away from the first and gets a leader line.
  const scene = (y: number, x = 5): Scene =>
    runScene(
      {
        data: { columns: { x: [x, x], y: [5, y], name: ["a", "b"] } },
        aes: { x: "x", y: "y", label: "name" },
        scales: { x: { domain: [0, 10] }, y: { domain: [0, 10] } },
        layers: [
          { geom: "label", position: "repel", positionParams: { leader: true, minGap: 30 } },
        ],
      },
      { width: 400, height: 300 },
    );
  const container = freshContainer();
  const live = mountSceneSvg(container, scene(5.1));
  const lines = () => [...live.svg.querySelectorAll(".gg-repel-leader")];
  const first = lines();
  expect(first.length).toBeGreaterThan(0);

  const moved = scene(5.1, 6);
  live.update(moved);
  expect(live.svg.isEqualNode(freshSvg(moved))).toBe(true);
  expect(lines()).toEqual(first);
  expect(lines().every((line, i) => line === first[i])).toBe(true);

  for (const next of [scene(9), scene(5.1)]) {
    live.update(next);
    expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
  }
  live.update(scene(9));
  expect(lines()).toHaveLength(0);
  live.destroy();
  container.remove();
});

test("other changes draw the text marks again", () => {
  const container = freshContainer();
  const live = mountSceneSvg(container, labelScene(0, plain));
  const special = labelScene(0.5, plain);
  for (const batch of special.batches) if (batch.kind === "glyphs") batch.texts[0] = "a\r\nb\0c";
  for (const next of [
    labelScene(0.5, boxed),
    labelScene(0.5, plain),
    special,
    labelScene(0.5, { geom: "label", params: { fill: "#eee" } }),
  ]) {
    live.update(next);
    expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
  }
  live.destroy();
  container.remove();
});

test("an axis label with a carriage return equals the first draw", () => {
  const scene = (x: string[]): Scene =>
    runScene(
      { data: { columns: { x, y: [1, 2] } }, aes: { x: "x", y: "y" }, layers: [{ geom: "point" }] },
      { width: 400, height: 300 },
    );
  const container = freshContainer();
  const live = mountSceneSvg(container, scene(["A\r", "B\r"]));
  const next = scene(["C\r", "D\r"]);
  live.update(next);
  expect(live.svg.isEqualNode(freshSvg(next))).toBe(true);
  live.destroy();
  container.remove();
});
