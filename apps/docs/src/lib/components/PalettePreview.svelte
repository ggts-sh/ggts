<script lang="ts">
  /**
   * Preview pane for a selected or hovered palette or ramp.
   * Keeps the static SVG visible with aria-busy until the live chart reports
   * `data-gg-ready="true"`, then swaps atomically with zero blank void.
   */
  import {
    domainNote,
    paletteDetail,
    paletteUsage,
    type PaletteRow,
  } from "$lib/catalog/palette-chooser";
  import CopyCode from "$lib/components/CopyCode.svelte";

  const READY_FALLBACK_MS = 10_000;

  const {
    row,
    staticChart,
    isInitialStatic,
    chartComponent: Chart,
    reverse,
    paper,
    narrow,
    onReverseChange,
    onPaperChange,
  }: {
    row: PaletteRow;
    staticChart: string;
    isInitialStatic: boolean;
    chartComponent: typeof import("./PaletteChart.svelte").default | undefined;
    reverse: boolean;
    paper: "light" | "dark";
    narrow: boolean;
    onReverseChange: (next: boolean) => void;
    onPaperChange: (next: "light" | "dark") => void;
  } = $props();

  let chartFrame = $state<HTMLElement>();
  let chartHeight = $state(380);
  let liveReady = $state(false);

  const note = $derived(domainNote(row.type));
  const pending = $derived(!liveReady && !isInitialStatic);
  const liveHeight = $derived(Math.max(200, Math.round(chartHeight)));

  $effect(() => {
    if (Chart === undefined || chartFrame === undefined) {
      liveReady = false;
      return;
    }
    const root = chartFrame;
    const ready = () =>
      root.querySelector('.gg-plot-root[data-gg-ready="true"]') !== null;
    if (ready()) {
      liveReady = true;
      return;
    }
    liveReady = false;
    const observer = new MutationObserver(() => {
      if (ready()) {
        liveReady = true;
        observer.disconnect();
      }
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-gg-ready"],
      childList: true,
      subtree: true,
    });
    const fallback = window.setTimeout(() => {
      liveReady = true;
      observer.disconnect();
    }, READY_FALLBACK_MS);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  });
</script>

<section class="preview" aria-label="Preview">
  {#if !narrow}
    <h2>{row.label}</h2>
    <p>{paletteDetail(row)}</p>
  {/if}
  <div
    class="chart"
    bind:this={chartFrame}
    bind:clientHeight={chartHeight}
    aria-busy={pending ? "true" : "false"}
  >
    {#if !liveReady}
      <div
        class={["static-chart", pending && "pending"]}
        aria-hidden={pending ? "true" : undefined}
      >
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG text from renderToSVGString -->
        {@html staticChart}
      </div>
    {/if}
    {#if Chart !== undefined}
      <div
        class={["live-chart", liveReady && "ready"]}
        aria-hidden={!liveReady}
      >
        <Chart {row} {reverse} {paper} height={liveHeight} />
      </div>
    {/if}
  </div>
  <div class="settings">
    <label class="check">
      <input
        type="checkbox"
        checked={reverse}
        onchange={(event) => onReverseChange(event.currentTarget.checked)}
      />
      Reverse
    </label>
    <label class="check">
      <input
        type="checkbox"
        checked={paper === "dark"}
        onchange={(event) =>
          onPaperChange(event.currentTarget.checked ? "dark" : "light")}
      />
      Dark paper
    </label>
  </div>
  <CopyCode language="svelte" code={paletteUsage(row, reverse)} />
  {#if note !== undefined}
    <p class="note">{note}</p>
  {/if}
</section>

<style>
  .preview {
    padding: 1rem;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
  }

  .preview h2 {
    margin: 0;
    font-size: 1.2rem;
  }

  .preview p {
    margin: 0.15rem 0 0.75rem;
    color: var(--site-muted);
    font-size: 0.88rem;
  }

  .preview .note {
    margin: 0.5rem 0 0;
  }

  .chart {
    position: relative;
    width: 100%;
    max-width: calc(clamp(260px, 44dvh, 380px) * 544 / 380);
    aspect-ratio: 544 / 380;
    margin-inline: auto;
    overflow: hidden;
    border-radius: var(--site-radius);
  }

  .static-chart,
  .live-chart {
    position: absolute;
    inset: 0;
  }

  .static-chart.pending {
    opacity: 0.72;
  }

  .static-chart > :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .live-chart:not(.ready) {
    opacity: 0;
    pointer-events: none;
    visibility: hidden;
  }

  .settings {
    display: flex;
    gap: 1.5rem;
    margin-top: 0.5rem;
  }

  .check {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.9rem;
  }

  input[type="checkbox"] {
    width: 1.05rem;
    height: 1.05rem;
    margin: 0;
    accent-color: var(--site-accent);
  }

  .preview :global(.code-block) {
    margin: 0.5rem 0 0;
  }

  @media (width < 64rem) {
    .preview {
      margin: 0 0 0.75rem;
      padding: 0.75rem;
    }

    .chart {
      max-width: none;
      aspect-ratio: auto;
      height: 300px;
    }
  }
</style>
