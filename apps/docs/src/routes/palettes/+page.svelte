<script lang="ts">
  import PaletteChooser from "$lib/components/PaletteChooser.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<PaletteChooser {...data} noun="palettes" />
