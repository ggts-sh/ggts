<script lang="ts">
  import { base } from "$app/paths";

  import CodeTabs from "$lib/CodeTabs.svelte";
  import BenchmarkTabs from "$lib/components/BenchmarkTabs.svelte";
  import CopyPrompt from "$lib/components/CopyPrompt.svelte";
  import InteractiveChart from "$lib/components/InteractiveChart.svelte";
  import UiButton from "$lib/components/UiButton.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<section class="hero" aria-labelledby="home-heading">
  <div class="hero-top">
    <h1 id="home-heading">
      ggts is a fast agent-native implementation of the grammar of graphics in
      TypeScript, inspired by ggplot2.
    </h1>
    <div class="actions" role="group" aria-label="Start">
      <UiButton variant="primary" href={`${base}/guide/getting-started`}
        >Get started</UiButton
      >
      <CopyPrompt prompt={data.prompt} />
    </div>
  </div>
  <div class="kyoto editorial-chart">
    <InteractiveChart
      title="Kyoto cherry blossoms"
      {...data.kyoto}
      load={() => import("$lib/home/KyotoPlot.svelte")}
    />
  </div>
</section>

<section aria-labelledby="transfer-heading">
  <header>
    <h2 id="transfer-heading">One chart in five languages</h2>
    <p>
      <a href={`${base}/guide/coming-from-ggplot2`}>Coming from ggplot2</a>
    </p>
  </header>
  <div class="transfer">
    <CodeTabs
      tabs={data.transfer.tabs}
      height={`${String(data.transfer.chart.sizes.wide.height)}px`}
    />
    <div class="chart-card transfer-chart editorial-chart">
      <InteractiveChart
        title="Palmer penguin body mass and flipper length"
        {...data.transfer.chart}
        load={() => import("$lib/home/TransferPlot.svelte")}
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
    {#each data.examples as { id, title, previewPath, paper } (id)}
      <li>
        <a
          class="gallery-tile"
          href={`${base}/examples/${id}`}
          aria-label={title}
          style:background={paper}
        >
          <img
            src={`${base}${previewPath}`}
            alt=""
            decoding="async"
            loading="lazy"
          />
        </a>
      </li>
    {/each}
  </ul>
</section>

<section class="proof-band" aria-labelledby="benchmarks-heading">
  <div class="proof-grid">
    <div class="proof-copy">
      <h2 id="benchmarks-heading">Benchmarks</h2>
      <p>Median time to draw or update an SVG chart in Chromium.</p>
      <p>
        <a
          href="https://github.com/ggts-sh/ggts/tree/main/benchmarks/competitive"
          >Benchmarks on GitHub</a
        >
      </p>
      <div class="negative-scope">
        <h3>When another library fits better</h3>
        <ul>
          <li>
            Streaming telemetry libraries such as uPlot fit high-frequency live
            line streams.
          </li>
          <li>
            WebGL libraries such as ECharts or deck.gl fit 3D scenes, globes,
            and tiled slippy maps.
          </li>
        </ul>
      </div>
    </div>
    <BenchmarkTabs />
  </div>
</section>

<style>
  section {
    padding-top: clamp(3.5rem, 6vw, 5.5rem);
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

  .hero {
    padding-top: clamp(1rem, 2.5vw, 2rem);
  }

  .hero-top {
    display: grid;
    align-items: end;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 1.25rem 2rem;
    margin-bottom: clamp(1.25rem, 2.5vw, 2rem);
  }

  h1 {
    max-width: 54rem;
    margin: 0;
    font-size: clamp(1.55rem, 2.55vw, 2.15rem);
    letter-spacing: -0.025em;
    line-height: 1.18;
    text-wrap: balance;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }

  .editorial-chart {
    --gg-ink: var(--site-ink);
    --gg-subtitleColor: var(--site-muted);
    --gg-axisText: var(--site-muted);
    --gg-interactionInk: var(--site-ink);
    --gg-focusRing: var(--site-accent);
    --gg-crosshair: var(--site-muted);
    --gg-selectionFill: color-mix(in srgb, var(--site-accent) 18%, transparent);
    --gg-selectionStroke: var(--site-accent);
    --gg-tooltipPaper: var(--site-card);
    --gg-tooltipInk: var(--site-ink);
    --gg-tooltipBorder: var(--site-line);
  }

  .kyoto {
    min-width: 0;
    --gg-paper: var(--site-paper);
    --gg-panel: var(--site-paper);
    --gg-letterboxFill: var(--site-paper);
    --gg-axisLine: var(--site-line);
    --gg-tickColor: var(--site-line);
    --gg-grid: transparent;
    --kyoto-warm: #f5edc4;
    --kyoto-cold: #dce8f2;
    --kyoto-industrial: #f3dcda;
    --kyoto-epoch: #545b66;
    --kyoto-ref: #b7c1cd;
    --kyoto-baseline: #6b7075;
    --kyoto-dot: #4a5568;
    --kyoto-line: var(--site-ink);
    --kyoto-latest: #2c5282;
    --kyoto-earliest: #c53030;
    --kyoto-record: #b3452f;
  }

  :global(:root[data-theme="dark"]) .kyoto {
    --kyoto-warm: #353022;
    --kyoto-cold: #1e2d3b;
    --kyoto-industrial: #3b2628;
    --kyoto-epoch: #b2b8c2;
    --kyoto-ref: #4a5360;
    --kyoto-baseline: #98a0ac;
    --kyoto-dot: #98a2b3;
    --kyoto-line: var(--site-ink);
    --kyoto-latest: #7bb0eb;
    --kyoto-earliest: #f27474;
    --kyoto-record: #f0866a;
  }

  .chart-card {
    min-width: 0;
    padding: 0.75rem;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
  }

  .transfer {
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 1.25rem;
  }

  .transfer :global(.code-block) {
    margin: 0;
  }

  .transfer-chart {
    --gg-paper: var(--site-card);
    --gg-panel: var(--site-card);
    --gg-letterboxFill: var(--site-card);
    --gg-grid: var(--site-line);
  }

  .themes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1.25rem;
  }

  .themes a {
    display: block;
    overflow: hidden;
    border: 1px solid var(--site-line);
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
    padding: 0.65rem 0.9rem;
    border-top: 1px solid var(--site-line);
    font: 600 0.85rem/1.4 var(--site-code-font);
  }

  .examples {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }

  .gallery-tile {
    display: block;
    aspect-ratio: 8 / 5;
    padding: 0.5rem;
    overflow: hidden;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    text-decoration: none;
  }

  .gallery-tile img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  @media (hover: hover) and (pointer: fine) {
    .themes a:hover,
    .gallery-tile:hover {
      border-color: var(--site-accent);
    }
  }

  .proof-band {
    margin-top: clamp(3.5rem, 6vw, 5.5rem);
    margin-bottom: -5rem;
    padding-block: clamp(2.75rem, 5vw, 4rem);
    background: var(--site-wash);
    box-shadow: 0 0 0 100vmax var(--site-wash);
    clip-path: inset(0 -100vmax);
  }

  .proof-grid {
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0, 1fr) min(100%, 620px);
    gap: 2rem clamp(2rem, 4vw, 4rem);
  }

  .proof-copy p {
    max-width: 28rem;
    margin: 0.65rem 0 0;
    color: var(--site-muted);
  }

  .negative-scope {
    margin-top: 1.75rem;
  }

  .negative-scope h3 {
    margin: 0 0 0.5rem;
    font-size: 1rem;
  }

  .negative-scope ul {
    display: grid;
    gap: 0.35rem;
    padding-left: 1.1rem;
    list-style: disc;
    color: var(--site-muted);
    font-size: 0.92rem;
    line-height: 1.45;
  }

  @media (max-width: 64rem) {
    .hero-top,
    .transfer,
    .proof-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .themes,
    .examples {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 47.99rem) {
    .proof-band {
      margin-bottom: -4rem;
    }
  }

  @media (max-width: 42rem) {
    .chart-card {
      padding: 0.45rem;
    }

    /* Horizontal snap rows keep small-screen charts legible. */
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

    .themes li,
    .examples li {
      scroll-snap-align: start;
    }
  }
</style>
