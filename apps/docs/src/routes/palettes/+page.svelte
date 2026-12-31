<script lang="ts">
  import { browser } from "$app/environment";
  import { base } from "$app/paths";
  import { page } from "$app/state";

  import PaletteChooser from "$lib/components/PaletteChooser.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();

  /** The address has no query while the site builds. */
  const requested = $derived(
    browser ? page.url.searchParams.get("scheme") : null,
  );
</script>

<PaletteChooser {...data} {requested} noun="palettes" />

<p class="footnote">
  A palette is colorblind-safe here if its author declares it. An audit of the
  others is on the <a href={`${base}/roadmap`}>roadmap</a>.
</p>

<style>
  .footnote {
    margin: 1.5rem 0 0;
    color: var(--site-muted);
    font-size: 0.88rem;
  }
</style>
