<script lang="ts">
  /**
   * One GeometryBatch (points / paths / areas / rects / segments / glyphs),
   * panel-local coordinates. Paint/shape/dash resolve through @ggts-sh/core
   * mark-paint (shared with the SVG-string and canvas serializers). Theme
   * defaults ride --gg-* custom properties (ink for strokes/points/text,
   * accent for fills). mark-elements.ts gives the elements of the marks, and
   * batch-presentation.svelte.ts draws them (focus order, interaction mute).
   */
  import {
    batchGlowFilter,
    batchKindClass,
    px,
    type BatchInteractionMask,
    type GeometryBatch,
    type ThemeTokens,
  } from "@ggts-sh/core";

  import { createBatchPresentation } from "./batch-presentation.svelte.js";

  const {
    batch,
    theme,
    focusMask = null,
    clipPath,
    idScope = "",
  }: {
    batch: GeometryBatch;
    theme: ThemeTokens;
    /** Semantic focus projected to renderer primitives for this batch. */
    focusMask?: BatchInteractionMask | null;
    /** Per-batch clip used when a sibling repel layer is unclipped. */
    clipPath?: string | undefined;
    /** Document-scoped id prefix matching SceneView `<defs>` resources. */
    idScope?: string;
  } = $props();

  const { draw, firstMarks } = createBatchPresentation({
    batch: () => batch,
    theme: () => theme,
    focusMask: () => focusMask,
    idScope: () => idScope,
  });

  /** Batch-level opacity; undefined = SVG default (1). */
  const alpha = $derived(batch.alpha === 1 ? undefined : px(batch.alpha));
  const kindClass = $derived(batchKindClass(batch));
  const glowFilter = $derived(batchGlowFilter(batch, "full", idScope));
</script>

<g
  clip-path={clipPath}
  filter={glowFilter}
  {@attach draw}
  class={`gg-batch gg-${kindClass}`}
  data-layer={batch.layerIndex}
  font-size={batch.kind === "glyphs" ? px(batch.size) : undefined}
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
