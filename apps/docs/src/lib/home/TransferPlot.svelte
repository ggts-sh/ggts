<script lang="ts">
  import { palmerPenguins } from "@ggts-sh/core/data";
  import { GGPlot, registerAll } from "@ggts-sh/svelte";

  import chartJson from "./transfer/chart.json?raw";
  import { parseTransferSpec } from "./transfer/spec";

  registerAll();

  const {
    width,
    height,
  }: {
    width: number;
    height: number;
  } = $props();

  const spec = parseTransferSpec(chartJson, palmerPenguins);
</script>

<GGPlot
  {spec}
  {width}
  {height}
  inspect={{ mode: "xy", pin: true }}
  ariaLabel="Palmer penguin body mass and flipper length"
/>
