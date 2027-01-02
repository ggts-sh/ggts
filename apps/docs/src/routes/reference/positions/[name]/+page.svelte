<script lang="ts">
  import { base } from "$app/paths";

  import CopyCode from "$lib/components/CopyCode.svelte";
  import { componentNameForGeom } from "$lib/component-name-for-geom";
  import ReferenceLede from "$lib/components/ReferenceLede.svelte";
  import { plotAesLiteral } from "$lib/reference-snippets";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const entry = $derived(data.entry);

  const primaryGeom = $derived(data.primaryGeom);
  const primaryComponent = $derived(
    primaryGeom === null ? "GeomBar" : componentNameForGeom(primaryGeom),
  );
  const geomName = $derived(data.geomName);
  const defaultStat = $derived(data.defaultStat);
  const plotAes = $derived(plotAesLiteral(geomName, defaultStat));
  const plotOpen = $derived(
    plotAes === "" ? "<GGPlot data={rows}>" : `<GGPlot data={rows} ${plotAes}>`,
  );

  // Minimal: position name only. Optional positionParams live in the table below.
  const svelteSnippet = $derived(
    `import { GGPlot, ${primaryComponent} } from "@ggts-sh/svelte";\n\n${plotOpen}\n  <${primaryComponent} position="${entry.name}" />\n</GGPlot>`,
  );

  const jsonSnippet = $derived(
    `{\n  "geom": "${geomName}",\n  "position": "${entry.name}"\n}`,
  );
</script>

<article class="position-detail prose" aria-labelledby="position-heading">
  <h1 id="position-heading"><code>position: "{entry.name}"</code></h1>
  <ReferenceLede text={entry.summary} />

  <h2 id="usage">Usage</h2>
  <CopyCode code={svelteSnippet} language="svelte" />
  <CopyCode code={jsonSnippet} language="json" />

  <h2 id="params">positionParams</h2>
  {#if entry.params.length === 0}
    <p>
      This position has no <code>positionParams</code>. Only jitter (width,
      height, seed) and nudge (x, y) accept parameters.
    </p>
  {:else}
    <dl class="param-list">
      {#each entry.params as param (param.name)}
        <div>
          <dt id={`param-${param.name}`}>
            <code>{param.name}</code>
            {#if param.required}
              <span class="badge">required</span>
            {/if}
          </dt>
          <dd>
            <p class="type"><code>{param.typeSummary}</code></p>
            <p>{param.description}</p>
          </dd>
        </div>
      {/each}
    </dl>
  {/if}

  <h2 id="default-for">Default for geoms</h2>
  {#if entry.defaultForGeoms.length === 0}
    <p>
      No geom uses this as its default position. Set it on the layer when
      needed.
    </p>
  {:else}
    <ul class="token-list">
      {#each entry.defaultForGeoms as geom (geom)}
        <li>
          <a href={`${base}/reference/geoms/${geom}`}
            ><code>{componentNameForGeom(geom)}</code></a
          >
        </li>
      {/each}
    </ul>
  {/if}

  <h2 id="compatible-geoms">Compatible geoms</h2>
  <ul class="token-list">
    {#each entry.compatibleGeoms as geom (geom)}
      <li>
        <a href={`${base}/reference/geoms/${geom}`}
          ><code>{componentNameForGeom(geom)}</code></a
        >
        {#if entry.defaultForGeoms.includes(geom)}
          <span class="badge">default</span>
        {/if}
      </li>
    {/each}
  </ul>

  {#if data.examples.length > 0}
    <h2 id="examples">Examples</h2>
    <ul class="example-list">
      {#each data.examples as example (example.id)}
        <li>
          <a href={`${base}${example.href}`}>{example.title}</a>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="back">
    <a href={`${base}/reference/positions`}>← All positions</a>
    ·
    <a href={`${base}/reference/geoms`}>Geoms</a>
    ·
    <a href={`${base}/reference/stats`}>Stats</a>
  </p>
</article>

<style>
  .position-detail {
    max-width: var(--site-reference-max);
    margin: 0 0 4rem;
  }

  h1 {
    margin: 0 0 0.5rem;
  }

  .param-list {
    margin: 1rem 0 0;
  }

  .param-list > div {
    display: grid;
    grid-template-columns: minmax(8rem, 0.28fr) minmax(0, 1fr);
    gap: 1rem;
    padding: 0.5rem 0;
  }

  .param-list dt {
    font-weight: 600;
  }

  .param-list dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .param-list .type {
    margin: 0 0 0.35rem;
    color: var(--site-muted);
    font-size: 0.88rem;
  }

  .param-list p {
    margin: 0;
  }

  @media (max-width: 40rem) {
    .param-list > div {
      grid-template-columns: 1fr;
      gap: 0.35rem;
    }
  }

  .badge {
    display: inline-block;
    margin-left: 0.35rem;
    padding: 0.05rem 0.4rem;
    border-radius: var(--site-radius);
    background: color-mix(in srgb, var(--site-ink) 8%, transparent);
    color: var(--site-muted);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    vertical-align: middle;
  }

  .token-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    margin: 0.75rem 0 0;
    padding: 0;
    list-style: none;
  }

  .example-list {
    margin: 0.75rem 0 0;
    padding-left: 1.2rem;
  }

  .back {
    margin-top: 2.5rem;
    color: var(--site-muted);
  }
</style>
