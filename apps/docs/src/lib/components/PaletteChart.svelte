<script lang="ts">
  /** The live chart of the Palettes page. */
  import { GGPlot, registerAll } from "@ggts-sh/svelte";

  import {
    paletteChart,
    type PaletteChartOptions,
  } from "$lib/theme-specimens/palette-chart";

  registerAll();

  const options: PaletteChartOptions = $props();
</script>

<GGPlot
  spec={paletteChart(options)}
  height={400}
  inspect={{ mode: "exact" }}
  ariaLabel={`Chart with the colors of ${options.row.label}`}
/>
