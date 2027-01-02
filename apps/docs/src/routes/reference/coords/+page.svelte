<script lang="ts">
  import { base } from "$app/paths";

  import CopyCode from "$lib/components/CopyCode.svelte";
  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { COORD_PICTOGRAMS } from "$lib/generated/reference-pictograms/coords";
  import {
    coordReferenceList,
    type CoordReferenceEntry,
  } from "$spec/coord-reference.js";

  let query = $state("");
  const all = coordReferenceList();
  const normalizedQuery = $derived(query.trim().toLocaleLowerCase());
  const results = $derived(
    normalizedQuery === ""
      ? all
      : all.filter((entry) => matchesCoord(entry, normalizedQuery)),
  );

  function matchesCoord(entry: CoordReferenceEntry, q: string): boolean {
    const haystack = [
      entry.name,
      entry.component,
      entry.helper,
      entry.helperAlias,
      entry.summary,
      ...entry.alsoHelpers,
      ...entry.alsoExportedAs,
      ...entry.builderMethods,
      ...entry.params.map((p) => p.name),
      ...entry.axisParams.map((p) => p.name),
    ]
      .join(" ")
      .toLocaleLowerCase();
    return haystack.includes(q);
  }
</script>

<article class="coord-reference" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Coords</h1>
  <p class="intro">
    Plot coordinate systems. Compose declaration-only shells such as
    <code>CoordFlip</code> and <code>CoordFixed</code>, or portable helpers such
    as <code>coordTransform</code>. One coord applies per plot; the last
    registered coord wins. Guide:
    <a href={`${base}/guide/facets-coordinates`}>Facets and coordinates</a>.
  </p>

  <label for="coord-search">Search</label>
  <input
    id="coord-search"
    type="search"
    bind:value={query}
    placeholder="flip, fixed, log10, ratio…"
    autocomplete="off"
  />

  <p class="count" aria-live="polite">
    {results.length}
    {results.length === 1 ? "coord" : "coords"}
  </p>

  <h2 id="all-coords">All coords</h2>
  {#if results.length === 0}
    <p class="empty">No match.</p>
  {:else}
    <ul class="results">
      {#each results as entry (entry.name)}
        <li>
          <a href={`${base}/reference/coords/${entry.slug}`}>
            <ReferencePictogram svg={COORD_PICTOGRAMS[entry.name] ?? ""} />
            <span class="body">
              <strong><code>{entry.component}</code></strong>
              <span class="meta">
                type <code>"{entry.typeLiteral}"</code>
                {#if entry.params.length > 0}
                  · {entry.params.map((p) => p.name).join(", ")}
                {:else}
                  · no options
                {/if}
                {#if entry.helper}
                  · <code>{entry.helper}</code>
                {/if}
              </span>
              <span class="summary">{entry.summary}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}

  <h2 id="how-to-set">How to set a coord</h2>
  <p>
    Prefer a typed shell as a child of <code>&lt;GGPlot&gt;</code>. Coords
    replace whole; only one coord is active. Omit coord for default Cartesian.
  </p>
  <CopyCode
    code={`import { GGPlot, GeomCol, CoordFlip } from "@ggts-sh/svelte";

<GGPlot data={rows} aes={{ x: "category", y: "value" }}>
  <GeomCol />
  <CoordFlip />
</GGPlot>`}
    language="svelte"
  />
  <p>
    Portable helpers assemble the same JSON for the builder or
    <code>normalize()</code>:
  </p>
  <CopyCode
    code={`import { coordFixed, coordTransform } from "@ggts-sh/spec";

coordFixed({ ratio: 1 })
// → { type: "fixed" }

coordTransform({ x: "log10", y: { transform: "sqrt", reverse: true } })
// → { type: "transform", x: { transform: "log10" }, y: { transform: "sqrt", reverse: true } }`}
    language="ts"
  />
  <p>
    Builder sugar includes <code>.coordFlip()</code>,
    <code>.coordTransform(…)</code>, <code>.coordFixed(…)</code>,
    <code>.coordEqual(…)</code>, and <code>.coordSf(…)</code>, plus
    <code>.coord(…)</code> for a full <code>CoordSpec</code> or the
    <code>"flip"</code> shorthand.
  </p>

  <h2 id="escape-hatch">Escape hatch</h2>
  <p>
    For a computed fragment, use
    <code>&lt;Coord value=&#123;spec&#125; /&gt;</code> where
    <code>value</code> is a <code>CoordSpec</code> or <code>"flip"</code>. Named
    shells are preferred when the form is known at authoring time.
  </p>
  <CopyCode
    code={`import { GGPlot, GeomPoint, Coord } from "@ggts-sh/svelte";

const coord = condition ? { type: "flip" } : { type: "fixed", ratio: 2 };

<GGPlot data={rows} aes={{ x: "x", y: "y" }}>
  <GeomPoint />
  <Coord value={coord} />
</GGPlot>`}
    language="svelte"
  />
  <p>
    <code>&lt;CoordCartesian /&gt;</code> registers
    <code>&#123; type: "cartesian" &#125;</code>, which
    <code>normalize()</code> drops when bare, so a child can reset a prior flip or
    fixed coord to Cartesian.
  </p>
</article>

<style>
  .coord-reference {
    max-width: var(--site-reference-max);
    margin: 0 0 4rem;
  }

  h1 {
    margin: 0 0 0.6rem;
  }

  .intro {
    max-width: 44rem;
    color: var(--site-muted);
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
