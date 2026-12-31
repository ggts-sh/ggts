import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { GGPlot } from "@ggts-sh/react";
import { scenarioSpec } from "../adapters/ggsvelte-svg";
import { makeMultiSeries, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const data = makeMultiSeries(3, 1000);

export function renderOnce(): SsrRender {
  const body = renderToString(
    createElement(GGPlot, {
      spec: { ...scenarioSpec("line-multiseries"), data: { columns: data } },
      width: PLOT_WIDTH,
      height: PLOT_HEIGHT,
    }),
  );
  return ssrRender(body, "path");
}
