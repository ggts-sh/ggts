<script lang="ts">
  /** A guide page. Its source is a Markdown file in `src/content/guide`. */
  import { base } from "$app/paths";

  import CopyForAi from "$lib/components/CopyForAi.svelte";
  import { attachSwitches } from "$lib/switch-controls";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const markdownHref = $derived(`${base}/guide/${data.page.slug}.md`);
</script>

<svelte:head>
  <link rel="alternate" type="text/markdown" href={markdownHref} />
</svelte:head>

{#key data.page.slug}
  <CopyForAi href={markdownHref} />

  <!-- The Markdown is part of the repository, never user input. -->
  <article class="guide prose" {@attach attachSwitches}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html data.html}
  </article>
{/key}
