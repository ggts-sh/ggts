<script lang="ts">
  import { base } from "$app/paths";

  import CopyCode from "$lib/components/CopyCode.svelte";
  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { STAT_PICTOGRAMS } from "$lib/generated/reference-pictograms/stats";
  import {
    statReferenceList,
    type StatReferenceEntry,
  } from "$spec/stat-reference.js";

  let query = $state("");
  const all = statReferenceList();
  const normalizedQuery = $derived(query.trim().toLocaleLowerCase());
  const results = $derived(
    normalizedQuery === ""
      ? all
      : all.filter((entry) => matchesStat(entry, normalizedQuery)),
  );

  function matchesStat(entry: StatReferenceEntry, q: string): boolean {
    const haystack = [
      entry.name,
      entry.summary,
      ...entry.generatedColumns,
      ...entry.compatibleGeoms,
      ...entry.defaultForGeoms,
    ]
      .join(" ")
      .toLocaleLowerCase();
    return haystack.includes(q);
  }
</script>

<article class="stat-reference" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Stats</h1>

  <label for="stat-search">Search</label>
  <input
    id="stat-search"
    type="search"
    bind:value={query}
    placeholder="count, bin, density…"
    autocomplete="off"
  />

  <p class="count" aria-live="polite">
    {results.length}
    {results.length === 1 ? "stat" : "stats"}
  </p>

  <h2 id="all-stats">All stats</h2>
  {#if results.length === 0}
    <p class="empty">No match.</p>
  {:else}
    <ul class="results">
      {#each results as entry (entry.name)}
        <li>
          <a href={`${base}/reference/stats/${entry.slug}`}>
            <ReferencePictogram svg={STAT_PICTOGRAMS[entry.name] ?? ""} />
            <span class="body">
              <strong><code>{entry.name}</code></strong>
              <span class="meta">
                {#if entry.generatedColumns.length > 0}
                  after_stat: {entry.generatedColumns.join(", ")}
                {:else}
                  no after_stat columns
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

  <h2 id="how-to-set">How to set a stat</h2>
  <p>
    On any geom shell, pass the <code>stat</code> prop. Only values listed on
    that geom's
    <a href={`${base}/reference/geoms`}>Geoms</a> page validate. Omit it to use the
    geom default.
  </p>
  <CopyCode
    code={`import { GGPlot, GeomBar } from "@ggts-sh/svelte";

<GGPlot data={rows} aes={{ x: "category" }}>
  <GeomBar stat="count" />
</GGPlot>`}
    language="svelte"
  />
</article>

<style>
  .stat-reference {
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
