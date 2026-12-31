/**
 * ggsvelte server render, line-3x1k (see ssr__ggsvelte__scatter-color for the
 * timed-path contract).
 */
import { renderToSVGString } from "@ggts-sh/core/render";
import { aes, gg } from "@ggts-sh/spec/portable";

import { makeMultiSeries, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const data = makeMultiSeries(3, 1000);

export function renderOnce(): SsrRender {
  const spec = gg(data, aes({ x: "x", y: "y", color: "series", group: "series" }))
    .geomLine()
    .toPortable();
  const svg = renderToSVGString(spec, { width: PLOT_WIDTH, height: PLOT_HEIGHT });
  return ssrRender(svg, "path");
}
