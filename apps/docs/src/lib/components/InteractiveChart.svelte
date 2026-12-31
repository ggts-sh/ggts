<script lang="ts">
  import { onMount, type Component } from "svelte";

  import { observeUserIntent } from "$lib/load-on-intent";

  /**
   * A static chart that becomes interactive when the reader points at it or
   * moves the focus into it. The chart code loads at that moment, because it
   * blocks the page for some time.
   *
   * The static chart and the live chart have the same height at each width, so
   * the page does not move. The button is for the keyboard: the static chart
   * has no other focus target. After the change, the focus goes to the plot
   * (#1362).
   */
  const {
    title,
    wide,
    narrow,
    height,
    load,
  }: {
    title: string;
    /** SVG text for a frame of 520px or more. */
    wide: string;
    /** SVG text for a smaller frame. */
    narrow: string;
    /** Height in px of the static chart and of the live chart. */
    height: { wide: number; narrow: number };
    load: () => Promise<{ default: Component }>;
  } = $props();

  let host = $state<HTMLElement | null>(null);
  let Live = $state<Component | null>(null);
  let loadStarted = $state(false);
  let liveReady = $state(false);
  let staticVisible = $state(true);
  let mounted = $state(false);
  /** The focus was in the static chart, so the live chart receives it. */
  let restoreFocus = $state(false);

  function startLoad(): void {
    if (loadStarted) return;
    loadStarted = true;
    void load().then((module) => {
      Live = module.default;
    });
  }

  function hideStatic(): void {
    if (liveReady) staticVisible = false;
  }

  function onFocusIn(): void {
    if (!liveReady) restoreFocus = true;
  }

  function onFocusOut(event: FocusEvent): void {
    // No related target: the focused button left the page.
    const next = event.relatedTarget;
    if (!(next instanceof Node) || host?.contains(next) === true) return;
    restoreFocus = false;
  }

  onMount(() => {
    mounted = true;
    return host === null ? undefined : observeUserIntent(host, startLoad);
  });

  /** Calls `done` when `find` finds an element in the frame. */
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

  // Reduced motion has no transition, so no transition event.
  $effect(() => {
    if (!liveReady) return;
    const timer = setTimeout(hideStatic, 250);
    return () => {
      clearTimeout(timer);
    };
  });

  $effect(() => {
    if (!liveReady || !restoreFocus) return;
    return whenPresent(".gg-capture", (capture) => {
      restoreFocus = false;
      const { activeElement, body } = document;
      if (activeElement === null || activeElement === body)
        capture.focus({ preventScroll: true });
    });
  });
</script>

<div
  class="interactive-chart"
  style:--wide-height={`${String(height.wide)}px`}
  style:--narrow-height={`${String(height.narrow)}px`}
  bind:this={host}
  onfocusin={onFocusIn}
  onfocusout={onFocusOut}
>
  <div class="frame">
    {#if staticVisible}
      <div
        class="static"
        class:fade-out={liveReady}
        ontransitionend={hideStatic}
      >
        <!-- eslint-disable svelte/no-at-html-tags -- SVG text from renderToSVGString -->
        <div class="wide">{@html wide}</div>
        <div class="narrow">{@html narrow}</div>
        <!-- eslint-enable svelte/no-at-html-tags -->
      </div>
    {/if}
    {#if !liveReady}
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
      <div class="live" class:revealed={liveReady}>
        <Live />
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
    height: var(--narrow-height);
  }

  .static {
    position: absolute;
    z-index: 1;
    inset: 0;
    transition: opacity var(--site-duration-popover) var(--site-ease-out);
  }

  .static.fade-out {
    opacity: 0;
    pointer-events: none;
  }

  .static > div,
  .static :global(svg) {
    width: 100%;
    height: 100%;
  }

  .wide {
    display: none;
  }

  /* `KyotoPlot.svelte` changes its labels at the same width. */
  @container (min-width: 520px) {
    .frame {
      height: var(--wide-height);
    }

    .wide {
      display: block;
    }

    .narrow {
      display: none;
    }
  }

  .live {
    height: 100%;
  }

  .live:not(.revealed) {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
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
