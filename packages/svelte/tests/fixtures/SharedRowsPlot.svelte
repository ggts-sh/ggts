<script lang="ts">
  /** `view` holds the rows of the chart and also a value that the chart does not use. */
  import {
    GeomLine,
    GeomPoint,
    GGPlot,
    type GGPlotProps,
  } from "../../src/lib/index.js";

  type Rows = NonNullable<GGPlotProps["data"]>;
  const { rows, onrender }: { rows: Rows; onrender: GGPlotProps["onrender"] } =
    $props();
  // svelte-ignore state_referenced_locally
  let view = $state.raw({ rows, lineRows: rows, hovered: 0 });

  export function change(next: Partial<typeof view>): void {
    view = { ...view, ...next };
  }
</script>

<GGPlot
  data={view.rows}
  aes={{ x: "x", y: "y" }}
  width={320}
  height={240}
  {onrender}
>
  <GeomPoint />
  <GeomLine data={view.lineRows} />
</GGPlot>
