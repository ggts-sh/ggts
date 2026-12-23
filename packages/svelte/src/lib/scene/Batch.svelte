<script lang="ts">
  /**
   * One GeometryBatch (points / paths / areas / rects / segments / glyphs),
   * panel-local coordinates. Paint/shape/dash resolve through @ggts-sh/core
   * mark-paint (shared with the SVG-string and canvas serializers). Theme
   * defaults ride --gg-* custom properties (ink for strokes/points/text,
   * accent for fills). mark-elements.ts gives the elements of the marks, and
   * batch-presentation.svelte.ts draws them (focus order, interaction mute).
   */
  import type {
    BatchInteractionMask,
    GeometryBatch,
    ThemeTokens,
  } from "@ggts-sh/core";

  import { createBatchPresentation } from "./batch-presentation.svelte.js";

  const {
    batch,
    theme,
    focusable = false,
    markLabel,
    focusMask = null,
    clipPath,
  }: {
    batch: GeometryBatch;
    theme: ThemeTokens;
    /** Make SVG point marks keyboard-focusable tooltip targets. */
    focusable?: boolean;
    /** Accessible name for one mark's source row. */
    markLabel?: ((row: number) => string) | undefined;
    /** Semantic focus projected to renderer primitives for this batch. */
    focusMask?: BatchInteractionMask | null;
    /** Per-batch clip used when a sibling repel layer is unclipped. */
    clipPath?: string | undefined;
  } = $props();

  const { draw, firstMarks } = createBatchPresentation({
    batch: () => batch,
    theme: () => theme,
    focusMask: () => focusMask,
    focusable: () => focusable,
    markLabel: () => markLabel,
  });

  /** Batch-level opacity; undefined = SVG default (1). */
  const alpha = $derived(batch.alpha === 1 ? undefined : batch.alpha);
  const kindClass = $derived(
    batch.kind === "paths" && batch.fills !== undefined ? "areas" : batch.kind,
  );
</script>

<g
  clip-path={clipPath}
  {@attach draw}
  class={`gg-batch gg-${kindClass}`}
  data-layer={batch.layerIndex}
  font-size={batch.kind === "glyphs" ? batch.size : undefined}
  text-anchor={batch.kind === "glyphs" ? batch.anchor : undefined}
  opacity={batch.kind === "points" ? undefined : alpha}
  fill-opacity={batch.kind === "points" ? alpha : undefined}
  stroke-opacity={batch.kind === "points" ? alpha : undefined}
  >{@html firstMarks}</g
>

<style>
  /* Ease interaction-mask opacity changes (legend emphasis, muteSiblings, etc.).
     Transition on direct mark children — not only [data-gg-focused] — so unmute
     on mask clear still eases. Default-off mute (#633) avoids gap flicker; this
     softens remaining mask transitions. Instant under prefers-reduced-motion. */
  /* svelte-ignore css_unused_selector */
  .gg-batch > :global(*) {
    transition: opacity 120ms ease;
  }

  @media (prefers-reduced-motion: reduce) {
    /* svelte-ignore css_unused_selector */
    .gg-batch > :global(*) {
      transition: none;
    }
  }
</style>
