<script lang="ts">
  import { base } from "$app/paths";

  import CopyCode from "$lib/components/CopyCode.svelte";
  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { POSITION_PICTOGRAMS } from "$lib/generated/reference-pictograms/positions";
  import {
    positionReferenceList,
    type PositionReferenceEntry,
  } from "$spec/position-reference.js";

  let query = $state("");
  const all = positionReferenceList();
  const normalizedQuery = $derived(query.trim().toLocaleLowerCase());
  const results = $derived(
    normalizedQuery === ""
      ? all
      : all.filter((entry) => matchesPosition(entry, normalizedQuery)),
  );

  function matchesPosition(entry: PositionReferenceEntry, q: string): boolean {
    const haystack = [
      entry.name,
      entry.summary,
      ...entry.params.map((p) => p.name),
      ...entry.compatibleGeoms,
      ...entry.defaultForGeoms,
    ]
      .join(" ")
      .toLocaleLowerCase();
    return haystack.includes(q);
  }
</script>

<article class="position-reference" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Positions</h1>

  <label for="position-search">Search</label>
  <input
    id="position-search"
    type="search"
    bind:value={query}
    placeholder="stack, dodge, jitter…"
    autocomplete="off"
  />

  <p class="count" aria-live="polite">
    {results.length}
    {results.length === 1 ? "position" : "positions"}
  </p>

  <h2 id="all-positions">All positions</h2>
  {#if results.length === 0}
    <p class="empty">No match.</p>
  {:else}
    <ul class="results">
      {#each results as entry (entry.name)}
        <li>
          <a href={`${base}/reference/positions/${entry.slug}`}>
            <ReferencePictogram svg={POSITION_PICTOGRAMS[entry.name] ?? ""} />
            <span class="body">
              <strong><code>{entry.name}</code></strong>
              <span class="meta">
                {#if entry.params.length > 0}
                  params: {entry.params.map((p) => p.name).join(", ")}
                {:else}
                  no positionParams
                {/if}
                · {entry.compatibleGeoms.length}
                {entry.compatibleGeoms.length === 1 ? "geom" : "geoms"}
                {#if entry.defaultForGeoms.length > 0}
                  · default for {entry.defaultForGeoms.length}
                {/if}
              </span>
              <span class="summary">{entry.summary}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}

  <h2 id="how-to-set">How to set a position</h2>
  <p>
    Pass the <code>position</code> prop on a geom shell. Only values listed on
    that geom's
    <a href={`${base}/reference/geoms`}>Geoms</a> page validate. Omit it to use the
    geom default.
  </p>
  <CopyCode
    code={`import { GGPlot, GeomBar } from "@ggts-sh/svelte";

<GGPlot data={rows} aes={{ x: "category", fill: "group" }}>
  <GeomBar position="dodge" />
</GGPlot>`}
    language="svelte"
  />
</article>

<style>
  .position-reference {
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

  .body {
    display: grid;
    gap: 0.25rem;
    min-width: 0;
  }

  .results a:hover strong {
    text-decoration: underline;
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
</style>
