<script lang="ts">
  import { base } from "$app/paths";
  import {
    SHARED_LAYER_PROPS,
    geomReferenceList,
    type GeomReferenceEntry,
  } from "$spec/geom-reference.js";

  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { GEOM_PICTOGRAMS } from "$lib/generated/reference-pictograms/geoms";

  let query = $state("");
  const all = geomReferenceList();
  const normalizedQuery = $derived(query.trim().toLocaleLowerCase());
  const results = $derived(
    normalizedQuery === ""
      ? all
      : all.filter((entry) => matchesGeom(entry, normalizedQuery)),
  );

  function matchesGeom(entry: GeomReferenceEntry, q: string): boolean {
    const haystack = [
      entry.name,
      entry.component,
      entry.summary,
      entry.defaultStat,
      entry.defaultPosition,
      ...entry.allowedStats,
      ...entry.allowedPositions,
      ...entry.params.map((p) => p.name),
      entry.aliasOf ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase();
    return haystack.includes(q);
  }
</script>

<article class="geom-reference" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Geoms</h1>

  <label for="geom-search">Search</label>
  <input
    id="geom-search"
    type="search"
    bind:value={query}
    placeholder="bar, point, line…"
    autocomplete="off"
  />

  <p class="count" aria-live="polite">
    {results.length}
    {results.length === 1 ? "geom" : "geoms"}
  </p>

  <h2 id="all-geoms">All geoms</h2>
  {#if results.length === 0}
    <p class="empty">No match.</p>
  {:else}
    <ul class="results">
      {#each results as entry (entry.name)}
        <li>
          <a href={`${base}/reference/geoms/${entry.slug}`}>
            <ReferencePictogram svg={GEOM_PICTOGRAMS[entry.name] ?? ""} />
            <span class="body">
              <strong><code>{entry.component}</code></strong>
              <span class="meta">
                <code>{entry.name}</code>
                · {entry.defaultStat} + {entry.defaultPosition}
                {#if entry.aliasOf !== undefined}
                  · alias of <code>{entry.aliasOf}</code>
                {/if}
              </span>
              <span class="summary">{entry.summary}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}

  <h2 id="shared-layer-props">Shared layer props</h2>
  <p>
    Every geom shell accepts these props in addition to its own params. On the
    JSON layer they are top-level fields next to <code>geom</code>.
  </p>
  <dl class="shared-props">
    {#each SHARED_LAYER_PROPS as prop (prop.name)}
      <div>
        <dt><code>{prop.name}</code></dt>
        <dd>
          <p class="type"><code>{prop.typeSummary}</code></p>
          <p>{prop.description}</p>
        </dd>
      </div>
    {/each}
  </dl>
</article>

<style>
  .geom-reference {
    max-width: var(--site-reference-max);
    margin: 0 0 4rem;
  }

  h1 {
    margin: 0 0 0.6rem;
  }

  h2 {
    margin: 2.5rem 0 0.75rem;
  }

  label {
    display: block;
    margin: 1.5rem 0 0.4rem;
    font-weight: 600;
  }

  input[type="search"] {
    width: min(100%, 28rem);
    padding: 0.55rem 0.75rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-wash, transparent);
    color: var(--site-ink);
    font: inherit;
  }

  .count {
    margin: 0.75rem 0 0;
    color: var(--site-muted);
    font-size: 0.9rem;
  }

  .empty {
    color: var(--site-muted);
  }

  .results {
    list-style: none;
    margin: 1rem 0 0;
    padding: 0;
  }

  .results a {
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 0.25rem 0.9rem;
    align-items: start;
    padding: 0.85rem 0;
    color: var(--site-ink);
    text-decoration: none;
  }

  .results a:hover strong {
    text-decoration: underline;
  }

  .body {
    display: grid;
    gap: 0.25rem;
    min-width: 0;
  }

  .meta {
    color: var(--site-muted);
    font-size: 0.88rem;
  }

  .summary {
    max-width: 44rem;
    color: var(--site-muted);
    font-size: 0.92rem;
  }

  .shared-props {
    margin: 1rem 0 0;
  }

  .shared-props > div {
    display: grid;
    grid-template-columns: minmax(7rem, 0.28fr) minmax(0, 1fr);
    gap: 1rem;
    padding: 0.5rem 0;
  }

  .shared-props dt {
    font-weight: 600;
  }

  .shared-props dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .shared-props .type {
    margin: 0 0 0.35rem;
    color: var(--site-muted);
    font-size: 0.88rem;
  }

  .shared-props p {
    margin: 0;
  }

  @media (max-width: 40rem) {
    .shared-props > div {
      grid-template-columns: 1fr;
      gap: 0.35rem;
    }
  }
</style>
