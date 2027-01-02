<script lang="ts">
  import { base } from "$app/paths";

  import PageIndex from "$lib/components/PageIndex.svelte";
  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { SECTION_PICTOGRAMS } from "$lib/generated/reference-pictograms/sections";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article class="reference-index" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Reference</h1>

  <section aria-labelledby="grammar-heading">
    <h2 id="grammar-heading">Grammar</h2>
    <ul class="grammar-grid">
      {#each data.grammar as entry (entry.path)}
        <li>
          <a href={`${base}${entry.path}`}>
            <ReferencePictogram svg={SECTION_PICTOGRAMS[entry.slug] ?? ""} />
            <span class="grammar-body">
              <strong>{entry.label}</strong>
              <span>{entry.description}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  </section>

  <PageIndex groups={data.groups} label="Additional reference sections" />
</article>

<style>
  .reference-index {
    max-width: var(--site-reference-max);
  }

  h1 {
    margin: 0 0 1.75rem;
  }

  h2 {
    margin: 0 0 0.85rem;
    font-size: 1.12rem;
  }

  section {
    margin-bottom: 2.5rem;
  }

  .grammar-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .grammar-grid a {
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    align-items: start;
    gap: 0.85rem;
    height: 100%;
    padding: 0.85rem 0.95rem;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
    color: var(--site-ink);
    text-decoration: none;
  }

  @media (hover: hover) and (pointer: fine) {
    .grammar-grid a:hover {
      border-color: var(--site-accent);
    }

    .grammar-grid a:hover strong {
      text-decoration: underline;
    }
  }

  .grammar-body {
    display: grid;
    gap: 0.25rem;
    min-width: 0;
  }

  .grammar-body strong {
    font-weight: 600;
  }

  .grammar-body span {
    color: var(--site-muted);
    font-size: 0.92rem;
    line-height: 1.4;
  }

  @media (max-width: 40rem) {
    .grammar-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
