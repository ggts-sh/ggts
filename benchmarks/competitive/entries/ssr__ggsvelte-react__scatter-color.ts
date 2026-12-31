import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { GGPlot } from "@ggts-sh/react";
import { scenarioSpec } from "../adapters/ggsvelte-svg";
import { makeScatter, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const data = makeScatter(1000);

export function renderOnce(): SsrRender {
  const body = renderToString(
    createElement(GGPlot, {
      spec: { ...scenarioSpec("scatter-color"), data: { columns: data } },
      width: PLOT_WIDTH,
      height: PLOT_HEIGHT,
    }),
  );
  return ssrRender(body, "circle");
}
