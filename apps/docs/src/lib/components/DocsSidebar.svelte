<script lang="ts">
  import { base } from "$app/paths";

  import {
    headingPage,
    NAVIGATION,
    type NavigationEntry,
    type NavigationOwner,
  } from "$lib/catalog/navigation";

  const {
    owner,
    path,
    onNavigate,
  }: {
    owner: NavigationOwner;
    path: string;
    onNavigate?: () => void;
  } = $props();

  // The rail and the dialog both hold a sidebar, so each heading id needs its own prefix.
  const uid = $props.id();
</script>

{#snippet link(entry: NavigationEntry)}
  <a
    href={`${base}${entry.path}`}
    aria-current={entry.path === path ? "page" : undefined}
    onclick={onNavigate}>{entry.label}</a
  >
{/snippet}

<nav
  class="docs-sidebar"
  aria-label={owner === "docs" ? "Docs pages" : "Reference pages"}
>
  {#each NAVIGATION[owner] as group, index (group.heading)}
    {@const page = headingPage(group)}
    {@const entries = page ? group.entries.slice(1) : group.entries}
    <section aria-labelledby={`${uid}-${String(index)}`}>
      <h2 id={`${uid}-${String(index)}`}>
        {#if page}{@render link(page)}{:else}{group.heading}{/if}
      </h2>
      {#if entries.length > 0}
        <ul>
          {#each entries as entry (entry.path)}
            <li>{@render link(entry)}</li>
          {/each}
        </ul>
      {/if}
    </section>
  {/each}
</nav>
