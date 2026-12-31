import { render } from "svelte/server";
import GGPlotChart from "../components/ggsvelte/GGPlotChart.svelte";
import { makeScatter, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const data = makeScatter(1000);

export function renderOnce(): SsrRender {
  const { body } = render(GGPlotChart, {
    props: { data, scenario: "scatter-color", width: PLOT_WIDTH, height: PLOT_HEIGHT },
  });
  return ssrRender(body, "circle");
}
