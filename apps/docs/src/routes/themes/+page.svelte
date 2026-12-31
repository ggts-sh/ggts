<script lang="ts">
  import { base } from "$app/paths";

  import ThemeWorkbench from "$lib/components/ThemeWorkbench.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();

  let workbench = $state<ThemeWorkbench>();
  const papers = $derived(
    Object.fromEntries(
      data.groups.flatMap(({ cards }) =>
        cards.map(({ name, paper }) => [name, paper]),
      ),
    ),
  );
</script>

<main class="themes-page">
  <header>
    <h1>Themes</h1>
    <p>
      One chart in each built-in theme. Select a theme to pair it with a palette
      and copy the code. The <a href={`${base}/reference/themes`}
        >themes reference</a
      > lists the components and the tokens.
    </p>
  </header>

  {#each data.groups as { label, cards }, index (label)}
    <section aria-labelledby={`theme-group-${String(index)}`}>
      <h2 id={`theme-group-${String(index)}`}>{label}</h2>
      <ul>
        {#each cards as card (card.name)}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onclick={(event) =>
                workbench?.open(card.name, event.currentTarget)}
            >
              <span
                class="chart"
                aria-hidden="true"
                style:background={card.paper}
              >
                <!-- eslint-disable-next-line svelte/no-at-html-tags -- a file from gen-theme-static-shells.ts -->
                {@html card.svg}
              </span>
              <span class="name">
                <strong>{card.label}</strong>
                <code>{card.name}</code>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}

  <ThemeWorkbench bind:this={workbench} {papers} />
</main>

<style>
  .themes-page {
    min-width: 0;
    padding-bottom: clamp(3rem, 7vw, 6rem);
  }

  header {
    max-width: 42.5rem;
    padding: clamp(2rem, 5vw, 3.5rem) 0 0.5rem;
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

  h2 {
    margin: 2.5rem 0 1rem;
    font-size: 1.35rem;
    letter-spacing: -0.01em;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  button {
    display: block;
    width: 100%;
    overflow: hidden;
    padding: 0;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
    color: var(--site-ink);
    cursor: pointer;
    font: inherit;
    text-align: left;
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      border-color: var(--site-accent);
    }
  }

  .chart {
    display: block;
    padding: 0.75rem 0.6rem 0.4rem;
  }

  .chart :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  .name {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 0.75rem;
    padding: 0.7rem 0.9rem;
    border-top: 1px solid var(--site-line);
    font-size: 0.9rem;
    line-height: 1.4;
  }

  .name strong {
    font-weight: 600;
  }

  .name code {
    color: var(--site-muted);
    font-size: 0.8rem;
  }

  @media (max-width: 64rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 42rem) {
    ul {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
