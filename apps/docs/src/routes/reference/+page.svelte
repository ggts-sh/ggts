<script lang="ts">
  import PageIndex from "$lib/components/PageIndex.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article class="reference-landing" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Reference</h1>
  <PageIndex groups={data.groups} label="Reference sections" />
</article>

<style>
  h1 {
    margin: 0 0 1.75rem;
  }
</style>
