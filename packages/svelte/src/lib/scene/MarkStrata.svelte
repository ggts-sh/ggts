<script lang="ts" module>
  import { getCanvasPainter, registerCanvasPainter } from "@ggts-sh/core/dom";
  import type CanvasA11yType from "../a11y/CanvasA11y.svelte";

  type CanvasA11yComponentType = typeof CanvasA11yType;

  let cachedCanvasA11y: CanvasA11yComponentType | null = null;
  let pendingPainterLoad: Promise<void> | null = null;
  let pendingA11yLoad: Promise<void> | null = null;

  function loadCanvasPainter(): Promise<void> {
    if (getCanvasPainter() !== null) return Promise.resolve();
    pendingPainterLoad ??= import("@ggts-sh/core/canvas")
      .then((mod) => {
        if (getCanvasPainter() === null)
          registerCanvasPainter(mod.paintStratum);
      })
      .finally(() => {
        pendingPainterLoad = null;
      });
    return pendingPainterLoad;
  }

  function loadCanvasA11y(): Promise<void> {
    if (cachedCanvasA11y !== null) return Promise.resolve();
    pendingA11yLoad ??= import("../a11y/CanvasA11y.svelte")
      .then((mod) => {
        cachedCanvasA11y = mod.default;
      })
      .finally(() => {
        pendingA11yLoad = null;
      });
    return pendingA11yLoad;
  }
</script>

<script lang="ts">
  /**
   * Mark-strata compositing for GGPlot (decision 0006).
   * Renders as a bare fragment so document order = paint order under
   * `.gg-plot-root`. Host owns paint ledger / readiness / shared a11y open.
   */
  import { untrack } from "svelte";
  import type { Stratum } from "@ggts-sh/core/internal";
  import type {
    BatchInteractionMask,
    GeometryBatch,
    RenderModel,
  } from "@ggts-sh/core";
  import { sceneLabel } from "@ggts-sh/core/internal";
  import { observeThemeChanges } from "@ggts-sh/core/dom";

  import {
    indexFocusBatches,
    resolveBatchFocusMasks,
  } from "./stratum-paint.js";
  import SceneView from "./SceneView.svelte";

  const {
    model,
    strata,
    container,
    ariaLabel,
    interactionMasks,
    a11yTableOpen,
    onA11yToggle,
    onPainted,
  }: {
    model: RenderModel;
    strata: readonly Stratum[];
    container?: HTMLDivElement | null | undefined;
    ariaLabel?: string | undefined;
    interactionMasks: readonly (BatchInteractionMask | null)[];
    a11yTableOpen: boolean;
    onA11yToggle: () => void;
    /** Only called after a successful paintStratum (context available). */
    onPainted: (runId: number, stratumKey: string) => void;
  } = $props();

  const hasCanvas = $derived(
    strata.some((stratum) => stratum.backend === "canvas"),
  );

  // Redraw canvases when the host theme flips (canvas colors resolve from
  // computed style at draw time; SVG re-resolves via CSS automatically).
  let themeEpoch = $state(0);
  let painterEpoch = $state(0);
  let a11yEpoch = $state(0);
  const CanvasA11yComponent = $derived.by(() => {
    void a11yEpoch;
    return hasCanvas ? cachedCanvasA11y : null;
  });
  const focusBatchIndex = $derived.by(() => {
    if (interactionMasks.length === 0) return;
    // Canvas repaint can read a mutable scene even when the masks are unchanged.
    void themeEpoch;
    return indexFocusBatches(model.scene.batches);
  });
  $effect(() => {
    if (!hasCanvas) return;
    const needPainter = getCanvasPainter() === null;
    const needA11y = cachedCanvasA11y === null;
    if (!needPainter && !needA11y) return;
    let cancelled = false;
    if (needPainter) {
      void loadCanvasPainter().then(
        () => {
          if (!cancelled) painterEpoch++;
        },
        () => {},
      );
    }
    if (needA11y) {
      void loadCanvasA11y().then(
        () => {
          if (!cancelled) a11yEpoch++;
        },
        () => {},
      );
    }
    return () => {
      cancelled = true;
    };
  });
  $effect(() => {
    if (!hasCanvas) return;
    return observeThemeChanges(container ?? null, () => {
      themeEpoch++;
    });
  });

  function masksFor(
    batches: readonly GeometryBatch[],
    index: ReadonlyMap<GeometryBatch, number> | undefined,
  ) {
    return resolveBatchFocusMasks(
      model.scene.batches,
      batches,
      interactionMasks,
      index,
    );
  }

  /** The theme of the last paint of each canvas. */
  const epochs = new WeakMap<HTMLCanvasElement, number>();

  /** Svelte attachment: paint stratum and signal first paint only on success. */
  function canvasAttachment(
    m: RenderModel,
    batches: GeometryBatch[],
    stratumKey: string,
  ) {
    const epoch = themeEpoch;
    void painterEpoch;
    const masks = masksFor(batches, focusBatchIndex);
    return (canvas: HTMLCanvasElement) => {
      const painter = getCanvasPainter();
      if (painter === null) return;
      const changedTheme = epochs.get(canvas) !== epoch;
      if (!painter(canvas, m.scene, batches, masks, changedTheme)) return;
      epochs.set(canvas, epoch);
      // untrack: write paint state without SUBSCRIBING (would re-attach loop).
      untrack(() => onPainted(m.runId, stratumKey));
    };
  }
</script>

{#if hasCanvas}
  <SceneView scene={model.scene} mode="chrome-bottom" {ariaLabel} />
  {#each strata as stratum, si (si)}
    {#if stratum.backend === "canvas"}
      <canvas
        class="gg-stratum gg-canvas"
        {@attach canvasAttachment(model, stratum.batches, `canvas:${si}`)}
      ></canvas>
      {#if CanvasA11yComponent !== null}
        <CanvasA11yComponent
          {model}
          batches={stratum.batches}
          sceneLabelText={ariaLabel ?? sceneLabel(model.scene)}
          open={a11yTableOpen}
          onToggle={onA11yToggle}
        />
      {/if}
    {:else}
      <SceneView
        scene={model.scene}
        mode="marks"
        batches={stratum.batches}
        focusMasks={() =>
          masksFor(
            stratum.batches,
            untrack(() => focusBatchIndex),
          )}
      />
    {/if}
  {/each}
  <SceneView scene={model.scene} mode="chrome-top" />
{:else}
  <SceneView scene={model.scene} {ariaLabel} focusMasks={interactionMasks} />
{/if}

<style>
  canvas.gg-stratum {
    display: block;
  }
</style>
