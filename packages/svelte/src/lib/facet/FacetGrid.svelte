<script module lang="ts">
  import { registerFacets } from "@ggts-sh/core";

  // Self-registration: facet runtime enters the bundle only when imported. Idempotent.
  registerFacets();
</script>

<script lang="ts">
  /**
   * <FacetGrid> — declaration-only grid-facet layer for <GGPlot> (#659 slice 5).
   * ggplot2-spelling shell over FacetInput rows/cols form. `rows`/`cols` accept
   * a bare string or `{ field, levels?, labels? }`. Keep `strip` nested.
   * Emits NO markup.
   */
  import type { FacetFieldInput, FacetInput } from "@ggts-sh/spec";

  import {
    createPlotLayer,
    definedProps,
  } from "../layers/plot-layer.svelte.js";

  type Props = {
    rows?: FacetFieldInput;
    cols?: FacetFieldInput;
    scales?: FacetInput["scales"];
    space?: FacetInput["space"];
    strip?: FacetInput["strip"];
  };

  const props: Props = $props();
  createPlotLayer("facet", () => {
    const defined = definedProps(props);
    return {
      ...(defined.rows !== undefined && { rows: defined.rows }),
      ...(defined.cols !== undefined && { cols: defined.cols }),
      ...(defined.scales !== undefined && { scales: defined.scales }),
      ...(defined.space !== undefined && { space: defined.space }),
      ...(defined.strip !== undefined && { strip: defined.strip }),
    };
  });
</script>
