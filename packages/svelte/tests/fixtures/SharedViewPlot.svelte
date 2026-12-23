<script lang="ts">
  /** `view` holds the inputs of the chart and also a value that the chart does not use. */
  import {
    GeomPoint,
    GGPlot,
    GuideLegend,
    Labs,
    ScaleXContinuous,
    type GGPlotProps,
  } from "../../src/lib/index.js";

  const { data, onrender }: Pick<GGPlotProps, "data" | "onrender"> = $props();
  let view = $state.raw({
    y: "a",
    point: { color: "g" },
    size: 3,
    title: "Title",
    min: 0,
    mode: "exclude" as const,
    hovered: 0,
  });

  export function change(next: Partial<typeof view>): void {
    view = { ...view, ...next };
  }
</script>

<GGPlot
  {data}
  aes={{ x: "x", y: view.y }}
  width={320}
  height={240}
  {onrender}
>
  <GeomPoint aes={view.point} size={view.size} />
  <Labs title={view.title} />
  <ScaleXContinuous domain={[view.min, 4]} />
  <GuideLegend channel="color" filter={{ mode: view.mode }} />
</GGPlot>
