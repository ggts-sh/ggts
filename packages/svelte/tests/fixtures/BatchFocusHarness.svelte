<script lang="ts">
  import type { BatchInteractionMask } from "@ggts-sh/core/internal";
  import type { GeometryBatch, ThemeTokens } from "@ggts-sh/core";

  import Batch from "../../src/lib/scene/Batch.svelte";

  const {
    batch,
    theme,
    focusMask = null,
  }: {
    batch: GeometryBatch;
    theme: ThemeTokens;
    focusMask?: BatchInteractionMask | null;
  } = $props();
</script>

<svg width="100" height="100">
  <Batch {batch} {theme} {focusMask} />
</svg>
