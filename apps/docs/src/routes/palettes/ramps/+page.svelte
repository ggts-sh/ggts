<script lang="ts">
  import { browser } from "$app/environment";
  import { page } from "$app/state";

  import PaletteChooser from "$lib/components/PaletteChooser.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();

  /** The address has no query while the site builds. */
  const requested = $derived(
    browser ? page.url.searchParams.get("scheme") : null,
  );
</script>

<PaletteChooser {...data} {requested} noun="ramps" />
