<!-- A parent that changes only the width. The test library marks all props of a chart as new. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import type { Readable } from "svelte/store";

  import GGPlot from "../../src/lib/GGPlot.svelte";

  let {
    width,
    ...plot
  }: Omit<ComponentProps<typeof GGPlot>, "width"> & {
    width: Readable<number>;
  } = $props();
</script>

<GGPlot {...plot} width={$width} />
