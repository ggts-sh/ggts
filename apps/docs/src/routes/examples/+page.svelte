<script lang="ts">
  import { afterNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import { onDestroy } from "svelte";

  import { galleryCatalog } from "$lib/catalog/gallery";
  import ExampleCard from "$lib/components/ExampleCard.svelte";
  import { EXAMPLE_TASKS, EXAMPLES } from "$lib/examples-manifest";
  import {
    filterGallery,
    parseGalleryFilter,
    serializeGalleryFilter,
    type GalleryFilter,
  } from "$lib/gallery-filter";

  const entries = galleryCatalog(EXAMPLES);
  const tags = [...new Set(entries.flatMap((entry) => entry.tags))].toSorted();
  const counts = EXAMPLE_TASKS.map((task) => ({
    task,
    count: entries.filter((entry) => entry.task === task).length,
  }));
  const ALL: GalleryFilter = { query: "", task: "", tag: "" };

  let filter = $state<GalleryFilter>({ ...ALL });
  let unknown = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  const results = $derived(filterGallery(entries, filter));
  const groups = $derived(
    EXAMPLE_TASKS.map((task) => ({
      task,
      entries: results.filter((entry) => entry.task === task),
    })).filter((group) => group.entries.length > 0),
  );

  /** Writes the filter to the address, so that a reader can share it or go back. */
  function writeAddress(replaceState: boolean): void {
    clearTimeout(timer);
    const url = new URL(page.url);
    url.search = serializeGalleryFilter(filter, url.searchParams).toString();
    void goto(url, {
      replaceState,
      keepFocus: true,
      noScroll: true,
    });
  }

  function change(next: Partial<GalleryFilter>): void {
    Object.assign(filter, next);
    unknown = false;
    writeAddress(false);
  }

  /** The first text adds an entry to the history. Later text replaces that entry. */
  function search(): void {
    unknown = false;
    clearTimeout(timer);
    timer = setTimeout(() => writeAddress(page.url.searchParams.has("q")), 180);
  }

  const PANORAMIC_RATIO = 2.2;
  const LARGE_MAP_WIDTH = 900;
  const LARGE_MAP_MIN_RATIO = 1.1;
  const SHOWCASE_WIDE_WIDTH = 768;
  const SHOWCASE_WIDE_MIN_RATIO = 1.6;
  const TALL_MAX_RATIO = 1.0;

  function tileLayout(
    width: number,
    height: number,
  ): "wide" | "large" | "tall" | "standard" {
    const ratio = width / height;
    // Panoramic strips (tile/heatmap, legend-focus) span two columns.
    if (ratio >= PANORAMIC_RATIO) return "wide";
    // Large multi-panel maps (Minard) span 2x2 so labels stay legible.
    if (width >= LARGE_MAP_WIDTH && ratio >= LARGE_MAP_MIN_RATIO)
      return "large";
    // Wider showcases (kyoto-sakura) span two columns rather than shrinking below 0.5x.
    if (width >= SHOWCASE_WIDE_WIDTH && ratio >= SHOWCASE_WIDE_MIN_RATIO)
      return "wide";
    // Portrait examples (linked-views) span two rows next to standard tiles.
    if (ratio < TALL_MAX_RATIO) return "tall";
    return "standard";
  }

  afterNavigate(({ type, from, to }) => {
    // `writeAddress` starts this navigation. The filter is newer than the address.
    if (type === "goto" && from?.route.id === to?.route.id) return;
    clearTimeout(timer);
    ({ filter, unknown } = parseGalleryFilter(page.url.searchParams, entries));
    if (unknown) writeAddress(true);
  });
</script>

<header class="gallery-intro">
  <h1>Gallery</h1>
</header>

<form class="filters" onsubmit={(event) => event.preventDefault()}>
  <div class="tasks" role="group" aria-label="Task">
    <button
      type="button"
      aria-pressed={filter.task === ""}
      onclick={() => change({ task: "" })}
      >All <span>{entries.length}</span></button
    >
    {#each counts as { task, count } (task)}
      <button
        type="button"
        aria-pressed={filter.task === task}
        onclick={() => change({ task })}>{task} <span>{count}</span></button
      >
    {/each}
  </div>
  <div class="search">
    <label for="gallery-search">Search</label>
    <input
      id="gallery-search"
      type="search"
      placeholder="legend, facet, canvas…"
      bind:value={filter.query}
      oninput={search}
    />
  </div>
  <div>
    <label for="gallery-tag">Tag</label>
    <select
      id="gallery-tag"
      value={filter.tag}
      onchange={(event) => change({ tag: event.currentTarget.value })}
    >
      <option value="">All tags</option>
      {#each tags as tag (tag)}<option>{tag}</option>{/each}
    </select>
  </div>
</form>

<p class="count" role="status">
  {results.length === entries.length
    ? ""
    : `${String(results.length)} of `}{entries.length}
  examples
  {#if unknown}
    · The address has an unknown task or tag. The filter ignores it.
  {/if}
</p>

{#each groups as group, groupIndex (group.task)}
  <section aria-labelledby={`gallery-${group.task}`}>
    <h2 id={`gallery-${group.task}`}>{group.task}</h2>
    <ul>
      {#each group.entries as { id, title, previewPath, previewWidth, previewHeight, paper, hasEmbeddedTitle }, index (id)}
        <!-- The first row loads with the page, and the first image has priority (#1364). -->
        {@const first = groupIndex === 0 && index < 3}
        {@const layout = tileLayout(previewWidth, previewHeight)}
        <li class={layout === "standard" ? undefined : `tile-${layout}`}>
          <ExampleCard
            {id}
            {title}
            {previewPath}
            {previewWidth}
            {previewHeight}
            {paper}
            {hasEmbeddedTitle}
            loading={first ? "eager" : "lazy"}
            fetchpriority={first && index === 0 ? "high" : "auto"}
          />
        </li>
      {/each}
    </ul>
  </section>
{:else}
  <p>
    No example matches the filter.
    <button type="button" class="clear" onclick={() => change(ALL)}
      >Show all examples</button
    >
  </p>
{/each}

<style>
  .gallery-intro {
    max-width: 42.5rem;
    padding: clamp(2rem, 5vw, 3.5rem) 0 1.5rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(2rem, 4vw, 2.75rem);
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  .filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 14rem);
    gap: 1rem;
  }

  .tasks {
    display: flex;
    grid-column: 1 / -1;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  button {
    min-height: 44px;
    padding: 0.5rem 0.9rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-card);
    color: var(--site-ink);
    font: 500 0.9rem/1.2 var(--site-font);
    cursor: pointer;
  }

  button span {
    margin-left: 0.25rem;
    color: var(--site-muted);
    font-variant-numeric: tabular-nums;
    font-weight: 400;
  }

  button[aria-pressed="true"] {
    border-color: var(--site-accent);
    box-shadow: inset 0 0 0 1px var(--site-accent);
  }

  label {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.82rem;
    font-weight: 600;
  }

  input,
  select {
    width: 100%;
    min-height: 44px;
    box-sizing: border-box;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-card);
    color: var(--site-ink);
    font: 400 1rem/1.3 var(--site-font);
  }

  input::placeholder {
    color: var(--site-muted);
    opacity: 1;
  }

  .count {
    margin: 0.75rem 0 0;
    color: var(--site-muted);
    font-size: 0.85rem;
  }

  section {
    margin-top: 2.25rem;
  }

  section:last-child {
    margin-bottom: clamp(3rem, 7vw, 6rem);
  }

  h2 {
    margin: 0 0 0.75rem;
    font-size: 1.25rem;
  }

  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    margin: 0 -0.4rem;
    padding: 0;
    list-style: none;
  }

  /* The padding holds the focus ring, which `content-visibility` cuts (#1364). */
  li {
    align-self: start;
    contain-intrinsic-size: auto 19rem;
    content-visibility: auto;
    padding: 0.4rem;
  }

  .clear {
    margin-left: 0.5rem;
  }

  @media (min-width: 46rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    li.tile-wide,
    li.tile-large {
      grid-column: span 2;
    }
  }

  /* Enable 3 columns at 74rem (1184px) so 640px portrait tiles stay >= 0.5x scale. */
  @media (min-width: 74rem) {
    ul {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    li.tile-large {
      grid-row: span 2;
    }

    li.tile-tall {
      grid-row: span 2;
    }
  }

  @media (max-width: 42rem) {
    .filters {
      grid-template-columns: 1fr;
    }
  }
</style>
