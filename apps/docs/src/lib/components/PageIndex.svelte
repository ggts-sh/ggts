<script lang="ts">
  /** The pages of a landing page: a link and one sentence for each page. */
  import { base } from "$app/paths";

  import { headingPage } from "$lib/catalog/navigation";
  import type { PageIndexGroup } from "$lib/route-types";

  const {
    groups,
    label,
  }: { groups: readonly PageIndexGroup[]; label: string } = $props();
</script>

<nav aria-label={label}>
  {#each groups as group (group.heading)}
    <section>
      {#if group.heading !== undefined && !headingPage(group)}
        <h2>{group.heading}</h2>
      {/if}
      <ul>
        {#each group.entries as entry (entry.path)}
          <li>
            <a href={`${base}${entry.path}`}>
              <strong>{entry.label}</strong>
              <span>{entry.description}</span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</nav>

<style>
  section + section {
    margin-top: 2.25rem;
  }

  h2 {
    margin: 0 0 0.5rem;
    font-size: 1.12rem;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: grid;
    grid-template-columns: minmax(10rem, 0.42fr) minmax(0, 1fr);
    align-items: baseline;
    gap: 1rem;
    padding: 0.45rem 0;
    color: var(--site-ink);
    text-decoration: none;
  }

  a:hover strong {
    text-decoration: underline;
  }

  strong {
    font-weight: 600;
  }

  span {
    color: var(--site-muted);
    font-size: 0.95rem;
    line-height: 1.4;
  }

  @media (max-width: 40rem) {
    a {
      grid-template-columns: 1fr;
      gap: 0.3rem;
    }
  }
</style>
