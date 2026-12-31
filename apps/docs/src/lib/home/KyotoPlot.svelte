<script lang="ts">
  import { GGPlot, registerAll } from "@ggts-sh/svelte";

  import { kyotoChart } from "./kyoto-chart";

  registerAll();

  let width = $state(0);
  let height = $state(0);
  /** `InteractiveChart.svelte` changes its static chart at the same width. */
  const spec = $derived(kyotoChart({ narrow: width < 520 }));
</script>

<div bind:clientWidth={width} bind:clientHeight={height}>
  {#if width > 0}
    <GGPlot
      {spec}
      {height}
      inspect={{ mode: "xy", pin: true, maxDistance: 24 }}
      ariaLabel="Date of full bloom of the Kyoto cherry trees, 812 to 2026"
    />
  {/if}
</div>

<style>
  div {
    height: 100%;
  }
</style>
