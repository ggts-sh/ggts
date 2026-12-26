<!-- A chart with statistics whose labels and theme can change. -->
<script lang="ts">
  import {
    GeomPoint,
    GeomSmooth,
    GGPlot,
    GuideLegend,
    Labs,
    Theme,
    type GGPlotProps,
  } from "../../src/lib/index.js";

  type Look = {
    title: string;
    color: string;
    theme: "light" | "dark";
    base: number;
    guideTitle?: string | undefined;
    guidePosition: "right" | "bottom";
  };
  const { start, ...plot }: { start: Look } & GGPlotProps = $props();
  // svelte-ignore state_referenced_locally
  let look = $state.raw(start);

  export function show(next: Look): void {
    look = next;
  }
</script>

<GGPlot {...plot}>
  <GeomPoint />
  <GeomSmooth method="lm" />
  <Labs title={look.title} color={look.color} />
  <Theme name={look.theme} titleSize={look.base} />
  <GuideLegend
    channel="color"
    title={look.guideTitle}
    position={look.guidePosition}
  />
</GGPlot>
