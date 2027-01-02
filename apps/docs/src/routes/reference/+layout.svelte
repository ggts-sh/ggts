<script lang="ts">
  import { base } from "$app/paths";

  import CopyForAi from "$lib/components/CopyForAi.svelte";

  import type { LayoutProps } from "./$types";

  const { data, children }: LayoutProps = $props();
  const markdownHref = $derived(`${base}${data.path}.md`);
</script>

<svelte:head>
  <link rel="alternate" type="text/markdown" href={markdownHref} />
</svelte:head>

<CopyForAi href={markdownHref} />
{@render children()}
