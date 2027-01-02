<script lang="ts">
  import { onMount, type Component } from "svelte";

  import { observeUserIntent } from "$lib/load-on-intent";

  interface ChartSize {
    readonly width: number;
    readonly height: number;
  }

  interface LivePlotProps {
    narrow?: boolean;
    width: number;
    height: number;
  }

  /**
   * A static chart that swaps atomically to a live plot on user intent.
   * Both static and live render at the exact same canonical width, height,
   * viewBox, and 480px narrow breakpoint so geometry shifts by < 1px across
   * hydration and container widths without letterboxing or fade ghosting.
   */
  const {
    title,
    wide,
    narrow,
    sizes,
    load,
  }: {
    title: string;
    /** SVG text for a container of 480px or more. */
    wide: string;
    /** SVG text for a container below 480px. */
    narrow: string;
    /** Canonical pixel dimensions shared by static and live SVGs. */
    sizes: { wide: ChartSize; narrow: ChartSize };
    load: () => Promise<{ default: Component<LivePlotProps> }>;
  } = $props();

  let host = $state<HTMLElement | null>(null);
  let containerWidth = $state(0);
  let Live = $state<Component<LivePlotProps> | null>(null);
  let loadStarted = $state(false);
  let liveReady = $state(false);
  let mounted = $state(false);
  /** Keyboard focus began inside the static placeholder, so restore it to the plot. */
  let restoreFocus = $state(false);

  const isNarrow = $derived(containerWidth > 0 && containerWidth < 480);
  const ratioOf = (size: ChartSize) =>
    `${String(size.width)} / ${String(size.height)}`;
  const activeSize = $derived(isNarrow ? sizes.narrow : sizes.wide);
  const wideRatio = $derived(ratioOf(sizes.wide));
  const narrowRatio = $derived(ratioOf(sizes.narrow));
  const chartRatio = $derived(isNarrow ? narrowRatio : wideRatio);

  function startLoad(): void {
    if (loadStarted) return;
    if (containerWidth === 0 && host !== null)
      containerWidth = host.clientWidth;
    loadStarted = true;
    void load().then((module) => {
      Live = module.default;
    });
  }

  function onFocusIn(): void {
    if (!liveReady) restoreFocus = true;
  }

  function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || host?.contains(next) === true) return;
    restoreFocus = false;
  }

  onMount(() => {
    mounted = true;
    return host === null ? undefined : observeUserIntent(host, startLoad);
  });

  /** Calls `done` once `selector` appears inside the frame. */
  function whenPresent(
    selector: string,
    done: (found: HTMLElement) => void,
  ): () => void {
    const root = host;
    if (root === null) return () => {};
    const check = (): boolean => {
      const found = root.querySelector<HTMLElement>(selector);
      if (found === null) return false;
      done(found);
      return true;
    };
    if (check()) return () => {};
    const observer = new MutationObserver(() => {
      if (check()) observer.disconnect();
    });
    observer.observe(root, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    return () => {
      observer.disconnect();
    };
  }

  $effect(() => {
    if (Live === null) return;
    return whenPresent('.gg-plot-root[data-gg-ready="true"]', () => {
      liveReady = true;
    });
  });

  $effect(() => {
    if (!liveReady || !restoreFocus) return;
    return whenPresent(".gg-capture", (capture) => {
      restoreFocus = false;
      const { activeElement, body } = document;
      if (activeElement === null || activeElement === body) {
        capture.focus({ preventScroll: true });
      }
    });
  });
</script>

<div
  class="interactive-chart"
  style:--wide-ratio={wideRatio}
  style:--narrow-ratio={narrowRatio}
  style:--chart-ratio={chartRatio}
  bind:this={host}
  bind:clientWidth={containerWidth}
  onfocusin={onFocusIn}
  onfocusout={onFocusOut}
>
  <div class="frame">
    {#if !liveReady}
      <div class="static">
        <!-- eslint-disable svelte/no-at-html-tags -- SVG text from renderToSVGString -->
        <div class="wide">{@html wide}</div>
        <div class="narrow">{@html narrow}</div>
        <!-- eslint-enable svelte/no-at-html-tags -->
      </div>
      <button
        type="button"
        class="load-interactive"
        onclick={startLoad}
        disabled={!mounted}
        aria-disabled={!mounted || loadStarted}
        aria-busy={loadStarted}
        aria-label={`Load interactive chart: ${title}`}
      >
        {loadStarted ? "Loading…" : "Load interactive chart"}
      </button>
    {/if}
    {#if Live !== null}
      <div class={["live", { revealed: liveReady }]}>
        <Live
          narrow={isNarrow}
          width={activeSize.width}
          height={activeSize.height}
        />
      </div>
    {/if}
  </div>
</div>

<style>
  .interactive-chart {
    min-width: 0;
    container-type: inline-size;
  }

  .frame {
    position: relative;
    aspect-ratio: var(--narrow-ratio);
  }

  .static {
    position: absolute;
    z-index: 1;
    inset: 0;
  }

  .live {
    position: relative;
    width: 100%;
    line-height: 0;
  }

  .static :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  .wide {
    display: none;
  }

  /* Matches core's 480px responsive guide breakpoint. */
  @container (min-width: 480px) {
    .frame {
      aspect-ratio: var(--wide-ratio);
    }

    .wide {
      display: block;
    }

    .narrow {
      display: none;
    }
  }

  .live:not(.revealed) {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
  }

  .live :global(.gg-plot-root) {
    display: block;
    width: 100% !important;
    height: auto !important;
    aspect-ratio: var(--chart-ratio);
  }

  .live :global(.gg-plot-root > svg.gg-plot) {
    display: block;
    width: 100%;
    height: auto;
  }

  .load-interactive {
    position: absolute;
    z-index: 2;
    right: 0.5rem;
    bottom: 0.5rem;
    min-height: 44px;
    padding: 0.4rem 0.8rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-card);
    color: var(--site-ink);
    font: 600 0.85rem/1.2 var(--site-font);
    cursor: pointer;
    transition: transform var(--site-duration-press) var(--site-ease-out);
  }

  /* A pointer or a tap on the chart loads it without the button. */
  .load-interactive:not(:focus-visible) {
    opacity: 0;
  }

  .load-interactive:active:not([aria-disabled="true"]) {
    transform: scale(0.97);
  }
</style>
