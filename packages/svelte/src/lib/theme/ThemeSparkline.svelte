<script lang="ts">
  /**
   * <ThemeSparkline> — declaration-only "sparkline" theme layer for <GGPlot>.
   * Chrome-free marks with collapsed layout margins; set labelsX/roles to opt in.
   * Accepts optional role overrides (`ink`, `paper`, …). Emits NO markup.
   */
  import {
    createNamedThemeLayer,
    type NamedThemeLayerProps,
  } from "./factory.svelte.js";

  const props: NamedThemeLayerProps = $props();
  createNamedThemeLayer("sparkline", () => props);
</script>
