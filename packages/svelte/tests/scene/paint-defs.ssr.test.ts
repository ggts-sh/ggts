/** SSR output parity for Svelte SceneView paint defs, glow filters, and XML escaping. */
import { describe, expect, it } from "vitest";

import { renderToSVGString, runPipeline } from "@ggts-sh/core";
import { aes, fillPaintLinear, gg, glow, strokePaintLinear } from "@ggts-sh/spec";

import "../../src/lib/host-init.js";
import SceneView from "../../src/lib/scene/SceneView.svelte";
import { renderSsrFixture } from "../helpers/ssr.js";

const SIZE = { width: 320, height: 200 } as const;

describe("Svelte SceneView paint defs SSR parity (#2304)", () => {
  it("emits namespaced gradients, glow filter, refs, and escapeXML output synchronously", () => {
    const spec = gg(
      {
        x: [1, 2, 3],
        lo: [1, 2, 1.5],
        hi: [3, 4, 3.5],
        lbl: [`a < b > c & "d"`, "ok", "ok"],
      },
      aes({ x: "x", ymin: "lo", ymax: "hi" }),
    )
      .geomRibbon({
        outline: "both",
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
        strokePaint: strokePaintLinear({
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          space: "panel",
          stops: [
            { offset: 0, color: "#111111" },
            { offset: 1, color: "#eeeeee" },
          ],
          fallback: "#111111",
        }),
        glow: glow({ color: "#00aaff", radius: 6, opacity: 0.4 }),
      })
      .geomText({
        aes: { y: "hi", label: "lbl" },
      })
      .spec();

    const model = runPipeline(spec, SIZE);
    const { body } = renderSsrFixture(SceneView, { scene: model.scene });
    const staticSvg = renderToSVGString(spec, SIZE);

    expect(body).toContain("<linearGradient");
    expect(body).toContain("<filter");
    expect(body).toContain("gg-paint-l0-p0-fill");
    expect(body).toContain("gg-paint-l0-p0-stroke");
    expect(body).toContain("gg-paint-l0-p0-glow");
    expect(body).toMatch(/fill="url\(#[^"]+-gg-paint-l0-p0-fill\)"/);
    expect(body).toMatch(/filter="url\(#[^"]+-gg-paint-l0-p0-glow\)"/);
    expect(body).toContain("a &lt; b &gt; c &amp; &quot;d&quot;");
    expect(staticSvg).toContain("a &lt; b &gt; c &amp; &quot;d&quot;");
    model.dispose();
  });
});
