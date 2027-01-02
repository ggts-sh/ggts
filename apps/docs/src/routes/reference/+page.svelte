<script lang="ts">
  import { base } from "$app/paths";

  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { SECTION_PICTOGRAMS } from "$lib/generated/reference-pictograms/sections";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article class="reference-index" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Reference</h1>

  <nav aria-label="Reference sections">
    <ul>
      {#each data.entries as entry (entry.path)}
        <li>
          <a href={`${base}${entry.path}`}>
            {#if entry.pictogram !== null}
              <ReferencePictogram
                svg={SECTION_PICTOGRAMS[entry.pictogram] ?? ""}
              />
            {:else}
              <span class="pictogram-slot" aria-hidden="true"></span>
            {/if}
            <strong>{entry.label}</strong>
            <span class="desc">{entry.description}</span>
          </a>
        </li>
      {/each}
    </ul>
  </nav>
</article>

<style>
  .reference-index {
    max-width: var(--site-reference-max);
  }

  h1 {
    margin: 0 0 1.75rem;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: grid;
    grid-template-columns: 30px minmax(10rem, 0.34fr) minmax(0, 1fr);
    align-items: center;
    gap: 0.4rem 0.9rem;
    padding: 0.45rem 0;
    color: var(--site-ink);
    text-decoration: none;
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover strong {
      text-decoration: underline;
    }
  }

  .pictogram-slot {
    width: 30px;
    height: 30px;
  }

  strong {
    font-weight: 600;
  }

  .desc {
    color: var(--site-muted);
    font-size: 0.95rem;
    line-height: 1.4;
  }

  @media (max-width: 40rem) {
    a {
      grid-template-columns: 30px minmax(0, 1fr);
      align-items: start;
      gap: 0.15rem 0.8rem;
    }

    .pictogram-slot {
      display: none;
    }

    strong,
    .desc {
      grid-column: 2;
    }

    a:has(.pictogram-slot) strong,
    a:has(.pictogram-slot) .desc {
      grid-column: 1 / -1;
    }
  }
</style>
