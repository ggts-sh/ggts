<script lang="ts">
  import { base } from "$app/paths";

  import CodeTabs from "$lib/CodeTabs.svelte";
  import BenchmarkTabs from "$lib/components/BenchmarkTabs.svelte";
  import CopyPrompt from "$lib/components/CopyPrompt.svelte";
  import ExampleCard from "$lib/components/ExampleCard.svelte";
  import InteractiveChart from "$lib/components/InteractiveChart.svelte";
  import UiButton from "$lib/components/UiButton.svelte";
  import { TRANSFER_TABS } from "$lib/home/transfer-tabs";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<section class="hero split" aria-labelledby="home-heading">
  <div class="pitch">
    <h1 id="home-heading">ggplot2’s grammar of graphics, in TypeScript</h1>
    <p>
      ggts draws fast SVG and canvas charts in React and Svelte, and it checks
      the JSON specs that agents write.
    </p>
    <div class="actions" role="group" aria-label="Start">
      <UiButton variant="primary" href={`${base}/guide/getting-started`}
        >Get started</UiButton
      >
      <CopyPrompt prompt={data.prompt} />
    </div>
  </div>
  <div class="chart-card kyoto">
    <InteractiveChart
      title="Kyoto cherry blossoms"
      {...data.kyoto}
      load={() => import("$lib/home/KyotoPlot.svelte")}
    />
  </div>
</section>

<section aria-labelledby="transfer-heading">
  <header>
    <h2 id="transfer-heading">From ggplot2 to TypeScript</h2>
    <p>Aesthetics, geoms, and themes keep their ggplot2 names.</p>
  </header>
  <div class="transfer">
    <CodeTabs tabs={TRANSFER_TABS} height="480px" />
    <div class="chart-card penguins">
      <InteractiveChart
        title="Penguin flippers and body mass"
        {...data.transfer}
        load={() => import("$lib/home/transfer/Chart.svelte")}
      />
    </div>
  </div>
</section>

<section aria-labelledby="themes-heading">
  <header>
    <h2 id="themes-heading">Themes</h2>
    <p><a href={`${base}/themes`}>All themes</a></p>
  </header>
  <ul class="themes">
    {#each data.themes as { theme, paper, svg } (theme)}
      <li>
        <a href={`${base}/themes`} aria-label={`${theme} theme`}>
          <span class="theme-chart" style:background={paper}>
            <!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG text from renderToSVGString -->
            {@html svg}
          </span>
          <strong>{theme}</strong>
        </a>
      </li>
    {/each}
  </ul>
</section>

<section aria-labelledby="gallery-heading">
  <header>
    <h2 id="gallery-heading">Gallery</h2>
    <p><a href={`${base}/examples`}>All examples</a></p>
  </header>
  <ul class="examples">
    {#each data.examples as example (example.id)}
      <li><ExampleCard {...example} /></li>
    {/each}
  </ul>
</section>

<section class="split" aria-labelledby="benchmarks-heading">
  <div class="pitch">
    <h2 id="benchmarks-heading">Benchmarks</h2>
    <p>Median time to draw or update an SVG chart in Chromium.</p>
    <p>
      <a href="https://github.com/ggts-sh/ggts/tree/main/benchmarks/competitive"
        >Benchmarks on GitHub</a
      >
    </p>
  </div>
  <BenchmarkTabs />
</section>

<style>
  section {
    padding-top: clamp(3.5rem, 7vw, 6rem);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 2rem;
    margin-bottom: 1.5rem;
  }

  h2,
  header p {
    margin: 0;
  }

  header p {
    color: var(--site-muted);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .split {
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: 2rem clamp(2rem, 4vw, 4rem);
  }

  .hero {
    padding-top: clamp(1.5rem, 4vw, 3.5rem);
  }

  .pitch p {
    max-width: 34rem;
    margin: 0.75rem 0 0;
    color: var(--site-muted);
  }

  .hero .pitch p {
    margin-top: 1.25rem;
    font-size: 1.15rem;
    line-height: 1.55;
  }

  h1 {
    margin: 0;
    font-size: clamp(2.2rem, 4.2vw, 3.6rem);
    letter-spacing: -0.035em;
    line-height: 1.05;
    text-wrap: balance;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1.75rem;
  }

  .chart-card {
    min-width: 0;
    padding: 1.25rem;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
  }

  /* The chart reads these variables, so it follows the mode of the page. */
  .kyoto {
    --chart-height: 460px;
    --gg-paper: var(--site-card);
    --gg-panel: var(--site-card);
    --gg-ink: var(--site-ink);
    --gg-subtitleColor: var(--site-muted);
    --gg-axisText: var(--site-muted);
    --gg-grid: var(--site-line);
    --kyoto-warm: #faf6e2;
    --kyoto-cold: #eaf1f8;
    --kyoto-industrial: #f9eae9;
    --kyoto-epoch: var(--site-muted);
    --kyoto-dot: #4a5568;
    --kyoto-line: var(--site-ink);
    --kyoto-record: #b3452f;
  }

  :global(:root[data-theme="dark"]) .kyoto {
    --kyoto-warm: #302e24;
    --kyoto-cold: #1f2c38;
    --kyoto-industrial: #382729;
    --kyoto-dot: #a5aebb;
    --kyoto-record: #f0866a;
  }

  .transfer {
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1.25rem;
  }

  .transfer :global(.code-block) {
    margin: 0;
  }

  /* The paper of the WSJ theme. */
  .penguins {
    --chart-height: 480px;
    background: #f8f2e4;
  }

  .themes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1.25rem;
  }

  .themes a {
    display: block;
    overflow: hidden;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
    color: var(--site-ink);
    text-decoration: none;
  }

  .theme-chart {
    display: block;
    padding: 0.75rem 0.6rem 0.4rem;
  }

  .theme-chart :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  .themes strong {
    display: block;
    padding: 0.7rem 0.9rem;
    border-top: 1px solid var(--site-line);
    font: 600 0.85rem/1.4 var(--site-code-font);
  }

  .examples {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
  }

  @media (max-width: 64rem) {
    .split,
    .transfer {
      grid-template-columns: minmax(0, 1fr);
    }

    .themes,
    .examples {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 42rem) {
    .kyoto {
      --chart-height: 360px;
    }

    .chart-card {
      padding: 0.6rem;
    }

    /* A row that the reader scrolls: small charts would not be readable. */
    .themes,
    .examples {
      grid-auto-columns: min(82vw, 20rem);
      grid-auto-flow: column;
      grid-template-columns: none;
      margin-inline: -1rem;
      padding-inline: 1rem;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-padding-inline: 1rem;
    }

    li {
      scroll-snap-align: start;
    }
  }
</style>
