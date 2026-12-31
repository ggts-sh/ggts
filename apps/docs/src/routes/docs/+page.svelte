<script lang="ts">
  import { base } from "$app/paths";

  import PageIndex from "$lib/components/PageIndex.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article aria-labelledby="docs-heading">
  <h1 id="docs-heading">Documentation</h1>
  <p class="lede">
    Agents read <a href={`${base}/llms.txt`}>llms.txt</a>. The
    <a href={`${base}/reference`}>reference</a> lists each geom, stat, scale, and
    option.
  </p>
  <PageIndex groups={data.groups} label="Documentation guides" />
</article>

<style>
  h1 {
    margin: 0;
  }

  .lede {
    max-width: 42rem;
    margin: 1rem 0 2rem;
    color: var(--site-muted);
  }
</style>
