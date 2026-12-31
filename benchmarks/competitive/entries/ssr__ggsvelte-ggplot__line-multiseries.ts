import { render } from "svelte/server";
import GGPlotChart from "../components/ggsvelte/GGPlotChart.svelte";
import { makeMultiSeries, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const data = makeMultiSeries(3, 1000);

export function renderOnce(): SsrRender {
  const { body } = render(GGPlotChart, {
    props: { data, scenario: "line-multiseries", width: PLOT_WIDTH, height: PLOT_HEIGHT },
  });
  return ssrRender(body, "path");
}
