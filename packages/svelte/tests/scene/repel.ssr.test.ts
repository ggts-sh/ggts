import { describe, expect, it } from "vitest";
import { aes, gg, guideNone } from "@ggts-sh/spec";

import SceneView from "../../src/lib/scene/SceneView.svelte";
import { modelFor } from "../helpers/model.js";
import { renderSsrFixture } from "../helpers/ssr.js";

describe("SceneView repelled glyphs SSR", () => {
  it("matches headless leaders and per-batch clipping", () => {
    const data = [
      { year: 2023, value: 10, series: "Alpha series" },
      { year: 2024, value: 10.1, series: "Alpha series" },
      { year: 2023, value: 10.04, series: "Beta series" },
      { year: 2024, value: 10.095, series: "Beta series" },
    ];
    const model = modelFor(
      gg(data, aes({ x: "year", y: "value", color: "series" }))
        .geomLine()
        .geomText({
          stat: "manual",
          fun: "last",
          aes: { label: "series" },
          position: "repel",
          positionParams: { leader: true },
          anchor: "start",
          dx: 6,
        })
        .guides({ color: guideNone() })
        .spec(),
    );

    const { body } = renderSsrFixture(SceneView, { scene: model.scene, mode: "full" });
    expect(body).toContain('class="gg-repel-leader"');
    expect(body).toMatch(/<g clip-path="url\(#[^)]+\)" class="gg-batch gg-paths/);
    expect(body).not.toMatch(/<g class="gg-batch gg-glyphs"[^>]*clip-path=/);
    model.dispose();
  });
});
