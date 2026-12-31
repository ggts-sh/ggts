<script lang="ts">
  /**
   * Child that registerPlotLayer's a full Layer during component init
   * (and unregisters on destroy). Used by PlotLayerRegistryPair / stress harness.
   */
  import { untrack } from "svelte";

  import { registerPlotLayer } from "../../src/lib/geoms/registry.svelte.js";
  import { type Layer } from "@ggts-sh/compose/internal";

  const {
    layer,
  }: {
    layer: Layer;
  } = $props();

  registerPlotLayer(untrack(() => layer));
</script>
