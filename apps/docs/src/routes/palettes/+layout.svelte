<script lang="ts">
  import { goto } from "$app/navigation";
  import { base } from "$app/paths";
  import { page } from "$app/state";

  import { nextRovingTabIndex } from "$lib/tab-roving";

  import type { LayoutProps } from "./$types";

  const { children }: LayoutProps = $props();

  const TABS = [
    { path: "/palettes", label: "Categorical" },
    {
      path: "/palettes/ramps",
      label: "Sequential, diverging, multi-sequential, and cyclic",
    },
  ] as const;
  const active = $derived(TABS.findIndex(({ path }) => page.route.id === path));

  const links: HTMLAnchorElement[] = $state([]);

  function onkeydown(event: KeyboardEvent, index: number): void {
    const next = nextRovingTabIndex(event.key, index, TABS.length);
    if (next === null) return;
    event.preventDefault();
    links[next]?.focus();
    void goto(`${base}${TABS[next]!.path}`, {
      keepFocus: true,
      noScroll: true,
    });
  }
</script>

<div class="palettes-page">
  <header>
    <h1>Palettes</h1>
    <p>
      The <a href={`${base}/reference/palettes`}>palettes reference</a> lists the
      scale components for each name.
    </p>
  </header>

  <div class="tabs" role="tablist" aria-label="Kind of palette">
    {#each TABS as { path, label }, index (path)}
      <a
        bind:this={links[index]}
        id={`palettes-tab-${String(index)}`}
        href={`${base}${path}`}
        role="tab"
        aria-selected={index === active}
        aria-controls="palettes-panel"
        tabindex={index === active ? 0 : -1}
        data-sveltekit-keepfocus
        data-sveltekit-noscroll
        onkeydown={(event) => onkeydown(event, index)}>{label}</a
      >
    {/each}
  </div>

  <div
    id="palettes-panel"
    role="tabpanel"
    aria-labelledby={`palettes-tab-${String(active)}`}
  >
    {@render children()}
  </div>
</div>

<style>
  .palettes-page {
    min-width: 0;
    padding-bottom: clamp(3rem, 7vw, 6rem);
  }

  header {
    max-width: 42.5rem;
    padding: clamp(2rem, 5vw, 3.5rem) 0 1.5rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(2rem, 4vw, 2.75rem);
    letter-spacing: -0.03em;
    line-height: 1.1;
  }

  header p {
    margin: 0.85rem 0 0;
    color: var(--site-muted);
    font-size: 1.02rem;
  }

  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.5rem;
    margin-bottom: 1.5rem;
    border-bottom: 1px solid var(--site-line);
  }

  .tabs a {
    display: flex;
    min-height: 44px;
    align-items: center;
    margin-bottom: -1px;
    padding-block: 0.45rem;
    border-bottom: 2px solid transparent;
    color: var(--site-muted);
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.25;
    text-decoration: none;
  }

  .tabs a:hover {
    color: var(--site-ink);
  }

  .tabs a[aria-selected="true"] {
    border-color: var(--site-accent);
    color: var(--site-ink);
  }
</style>
