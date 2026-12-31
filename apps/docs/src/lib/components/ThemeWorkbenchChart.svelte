<script lang="ts">
  /** The live chart of the theme dialog. It has the data and the layers of the cards. */
  import { GGPlot, registerAll } from "@ggts-sh/svelte";
  import type { ThemeName } from "@ggts-sh/spec";

  import type { SchemeName } from "$lib/theme-specimens/catalog";
  import { themeComparisonChart } from "$lib/theme-specimens/comparison";

  registerAll();

  const { theme, scheme }: { theme: ThemeName; scheme: SchemeName } = $props();

  let height = $state(0);
</script>

<div bind:clientHeight={height}>
  {#if height > 0}
    <GGPlot
      spec={themeComparisonChart(theme, scheme)}
      {height}
      inspect={{ mode: "x" }}
      ariaLabel={`Stocks, bread, and exports with the theme ${theme} and the palette ${scheme}`}
    />
  {/if}
</div>

<style>
  div {
    height: 100%;
  }
</style>
