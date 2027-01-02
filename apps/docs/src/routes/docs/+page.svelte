<script lang="ts">
  import { base } from "$app/paths";

  import PageIndex from "$lib/components/PageIndex.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article aria-labelledby="docs-heading">
  <h1 id="docs-heading">Documentation</h1>
  <p class="lede">
    Start with <a href={`${base}/guide/getting-started`}>Getting started</a>,
    <a href={`${base}/guide/coming-from-ggplot2`}>Coming from ggplot2</a>, or a
    <a href="#guides">guide</a> below.
    <a href={`${base}/guide/agents`}>Agent sandboxes</a> runs isolated
    <code>PortableSpec</code> JSON pipelines. The
    <a href={`${base}/reference`}>Reference</a> documents each geom, stat, scale,
    option, and CLI flag.
  </p>
  <div id="guides">
    <PageIndex groups={data.groups} label="Documentation guides" />
  </div>
  <section class="negative-scope" aria-labelledby="negative-scope-heading">
    <h2 id="negative-scope-heading">When another library fits better</h2>
    <ul>
      <li>
        <strong>Real-time streaming telemetry:</strong> streaming libraries such as
        uPlot fit high-frequency live line streams.
      </li>
      <li>
        <strong>3D and WebGL rendering:</strong> WebGL libraries such as deck.gl or
        echarts-gl fit 3D scenes, globes, and tiled maps.
      </li>
      <li>
        <strong>Force-directed graphs:</strong> graph-layout libraries fit node-link
        diagrams and physics layouts.
      </li>
    </ul>
  </section>
</article>

<style>
  h1 {
    margin: 0;
  }

  .lede {
    max-width: var(--site-article-max);
    margin: 1rem 0 2rem;
    color: var(--site-muted);
  }

  .negative-scope {
    max-width: var(--site-article-max);
    margin-top: 2.75rem;
  }

  .negative-scope h2 {
    margin: 0 0 0.75rem;
  }

  .negative-scope ul {
    margin: 0;
    padding-left: 1.2rem;
    color: var(--site-muted);
  }

  .negative-scope li + li {
    margin-top: 0.45rem;
  }

  .negative-scope strong {
    color: var(--site-ink);
    font-weight: 600;
  }
</style>
