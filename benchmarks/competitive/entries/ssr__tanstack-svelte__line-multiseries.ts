/**
 * TanStack Charts Svelte server render, line-3x1k (see scatter-color entry).
 */
import { render } from "svelte/server";

import LineChart from "../components/tanstack-svelte/LineChart.svelte";
import { makeMultiSeries, PLOT_HEIGHT, PLOT_WIDTH } from "../scenarios";
import { ssrRender, type SsrRender } from "./ssr-render";

const cols = makeMultiSeries(3, 1000);
const rows = cols.x.map((x, i) => ({ x, y: cols.y[i]!, series: cols.series[i]! }));

export function renderOnce(): SsrRender {
  const { body } = render(LineChart, {
    props: { rows, width: PLOT_WIDTH, height: PLOT_HEIGHT },
  });
  return ssrRender(body, "path");
}
