<script lang="ts">
  /**
   * Renders a computed Scene as SVG. The chrome (paper, titles, grid, axes,
   * strips, legends) is the text of core's sceneChromeSVG, which escapes each
   * value, so it is the same as in renderToSVGString. The marks are elements,
   * because focus and interaction update them one by one. All theme colors
   * ride --gg-* custom properties with the resolved role tokens as fallbacks.
   *
   * `mode` supports the compositing strata (decision 0006): "full" renders
   * the whole plot in one SVG (the all-SVG common case); "chrome-bottom"
   * (paper/grid/axes/strips), "marks" (a batch subset, panel-clipped), and
   * "chrome-top" (titles/legends/caption) render the sandwich slices around
   * canvas strata. Ids are namespaced by Svelte's $props.id() so several plots
   * on a page never collide.
   */
  import { untrack } from "svelte";
  import type { BatchInteractionMask } from "@ggts-sh/core/internal";
  import type { GeometryBatch, Scene } from "@ggts-sh/core";
  import {
    collectPaintResources,
    groupBatchesByPanel,
    paintDefsSvg,
    px,
    sceneChromeSVG,
    sceneLabel,
  } from "@ggts-sh/core/internal";

  import Batch from "./Batch.svelte";
  import { syncPaintDefs, trusted } from "./batch-presentation.svelte.js";
  import ChromeSlice from "./ChromeSlice.svelte";
  import { resolveBatchFocusMasks } from "./stratum-paint.js";

  type Mode = "full" | "chrome-bottom" | "marks" | "chrome-top";

  const {
    scene,
    mode = "full",
    ariaLabel,
    batches = null,
    focusMasks = [],
  }: {
    scene: Scene;
    mode?: Mode;
    /** Plot-level accessible name; falls back to the label derived from scene labs. */
    ariaLabel?: string | undefined;
    /** Batch subset for mode "marks" (defaults to every scene batch). */
    batches?: GeometryBatch[] | null;
    focusMasks?:
      | readonly (BatchInteractionMask | null)[]
      | (() => readonly (BatchInteractionMask | null)[]);
  } = $props();

  const uid = $props.id();
  const idScope = `${uid}-`;

  const label = $derived(ariaLabel ?? sceneLabel(scene));
  const chrome = $derived(sceneChromeSVG(scene, mode, idScope));
  const named = $derived(mode === "full" || mode === "chrome-bottom");
  const drawMarks = $derived(mode === "full" || mode === "marks");
  const markBatches = $derived(batches ?? scene.batches);
  // Mixed strata share their scene index for each focus update.
  const markFocusMasks = $derived(
    typeof focusMasks === "function"
      ? focusMasks()
      : resolveBatchFocusMasks(scene.batches, markBatches, focusMasks),
  );
  // Bucket batches by panel once. Batch count grows with panel count (the
  // pipeline emits per layer per panel), so testing every batch against every
  // panel cost ~O(layers x panels^2) per render. Same routing the SVG-string
  // and canvas renderers use, so all three drop a batch with a panelIndex that
  // is not a real bucket (NaN, fractional, out of range) identically.
  //
  // Batches and their original indices stay in parallel arrays rather than
  // paired objects: a fresh wrapper per recompute would fail the keyed each's
  // identity check and re-run every Batch's props, where the batch object
  // itself keeps its identity across a rebucket.
  const panelBatches = $derived(
    groupBatchesByPanel(scene.panels.length, markBatches, true),
  );
  const paintDefs = $derived.by(() => {
    if (!drawMarks) return "";
    const { paints, glows } = collectPaintResources({
      ...scene,
      batches: panelBatches.byPanel.flat(),
    });
    return paintDefsSvg(paints, glows, idScope);
  });
  const firstPaintDefs = trusted(untrack(() => paintDefs));
  const initialPaintMarkup = `${firstPaintDefs}`;
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={px(scene.width)}
  height={px(scene.height)}
  viewBox={`0 0 ${px(scene.width)} ${px(scene.height)}`}
  role={named ? "img" : "presentation"}
  aria-label={named ? label : undefined}
  aria-hidden={named ? undefined : "true"}
  class={mode === "full" ? "gg-plot" : `gg-plot gg-stratum gg-svg-${mode}`}
  data-gg-layout={scene.layout}
  font-family={scene.theme.fontFamily}
  font-size={px(scene.theme.fontSize)}
  font-weight={scene.theme.fontWeight}
  style:font-variant-numeric="tabular-nums"
  text-rendering="optimizeLegibility"
  shape-rendering="geometricPrecision"
>
  {#if named}
    <title>{label}</title>
  {/if}
  <ChromeSlice markup={chrome.head} />
  {#if drawMarks}
    <defs
      {@attach (defs: Element) =>
        syncPaintDefs(defs, paintDefs, initialPaintMarkup)}
    >
      {#each scene.panels as panel, i (i)}
        {#if panel.clip !== false}
          <clipPath id={`${uid}-clip-${i}`}>
            <rect width={px(panel.width)} height={px(panel.height)} />
          </clipPath>
        {/if}
      {/each}
      {@html firstPaintDefs}
    </defs>
  {/if}
  <ChromeSlice markup={chrome.letterboxes} />
  {#each scene.panels as panel, i (i)}
    {@const perBatchClip =
      panel.clip !== false &&
      (panelBatches.byPanel[i] ?? []).some(
        (batch) => batch.kind === "glyphs" && batch.clip === false,
      )}
    <g
      class="gg-panel"
      data-panel={i}
      transform={`translate(${px(panel.x)},${px(panel.y)})`}
    >
      <ChromeSlice markup={chrome.panels[i]!.below} />
      {#if drawMarks}
        <g
          class="gg-marks"
          clip-path={panel.clip === false || perBatchClip
            ? undefined
            : `url(#${uid}-clip-${i})`}
        >
          {#each panelBatches.byPanel[i] ?? [] as batch, k (panelBatches.indices?.[i]?.[k] ?? k)}
            <Batch
              {batch}
              theme={scene.theme}
              {idScope}
              focusMask={markFocusMasks[panelBatches.indices?.[i]?.[k] ?? -1] ??
                null}
              clipPath={perBatchClip &&
              !(batch.kind === "glyphs" && batch.clip === false)
                ? `url(#${uid}-clip-${i})`
                : undefined}
            />
          {/each}
        </g>
      {/if}
      <ChromeSlice markup={chrome.panels[i]!.above} />
    </g>
    <ChromeSlice markup={chrome.panels[i]!.after} />
  {/each}
  <ChromeSlice markup={chrome.tail} />
</svg>

<style>
  @font-face {
    font-family: "Roboto Condensed";
    src: url("../fonts/RobotoCondensed-Light.woff2") format("woff2");
    font-style: normal;
    font-weight: 300;
    font-display: swap;
  }

  @font-face {
    font-family: "Roboto Condensed";
    src: url("../fonts/RobotoCondensed-Regular.woff2") format("woff2");
    font-style: normal;
    font-weight: 400;
    font-display: swap;
  }

  @font-face {
    font-family: "Roboto Condensed";
    src: url("../fonts/RobotoCondensed-Bold.woff2") format("woff2");
    font-style: normal;
    font-weight: 700;
    font-display: swap;
  }

  @media (forced-colors: active) {
    .gg-plot {
      forced-color-adjust: none;
    }

    .gg-plot :global(text) {
      fill: CanvasText;
    }

    .gg-plot :global(.gg-paper),
    .gg-plot :global(.gg-panel-background) {
      fill: Canvas;
    }

    .gg-plot :global(.gg-grid) {
      stroke: GrayText;
    }

    .gg-plot :global(.gg-axis-line),
    .gg-plot :global(.gg-tick line),
    .gg-plot :global(.gg-panel-border) {
      stroke: CanvasText;
    }
  }
</style>
