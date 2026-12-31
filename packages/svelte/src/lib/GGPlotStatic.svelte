<script
  lang="ts"
  generics="Row extends Record<string, CellValue> = Record<string, CellValue>"
>
  /**
   * <GGPlotStatic> — zero-interaction Svelte plot component.
   *
   * Renders the declarative plot grammar (spec or children) without importing
   * the interaction runtime, candidate store, tooltip, legend chrome, or
   * export helpers.
   */
  import { isContainerWidthProp, plotLabel } from "@ggts-sh/compose/internal";
  import { sceneLabel } from "@ggts-sh/core/internal";
  import { type CellValue } from "@ggts-sh/core";

  import { plotRootInlineStyle } from "./assembly/root-style.js";
  import { themeTokensToCss } from "./chrome/theme-css.js";
  import { provideRegistry } from "./geoms/registry.svelte.js";
  import { createStaticPlotRuntime } from "./runtime/static-runtime.svelte.js";
  import MarkStrata from "./scene/MarkStrata.svelte";
  import type { GGPlotStaticProps } from "./static-plot-props.js";

  const props: GGPlotStaticProps<Row> = $props();

  const registry = provideRegistry();
  let root = $state<HTMLDivElement | null>(null);
  let a11yTableOpen = $state(false);

  const runtime = createStaticPlotRuntime({
    registry,
    root: () => root,
    get props() {
      return props;
    },
  });

  const themeStyle = $derived(
    runtime.model === null ? "" : themeTokensToCss(runtime.model.scene.theme),
  );
  const rootStyle = $derived(
    plotRootInlineStyle({
      needsSizedBox: runtime.hasCanvas,
      containerWidth: isContainerWidthProp(props.width),
      sceneWidth: runtime.model?.scene.width ?? runtime.resolvedWidth,
      sceneHeight: runtime.model?.scene.height ?? runtime.resolvedHeight,
      themeStyle,
    }),
  );

  /** Clear committed grow-mode scale state so the next render re-trains scales. */
  export function resetScales(): void {
    runtime.resetScales();
  }
</script>

<!-- Declaration-only children register before root attributes read derived state during SSR. -->
{@render props.children?.()}

<div
  bind:this={root}
  class={[
    "gg-plot-root",
    { "gg-container-width": isContainerWidthProp(props.width) },
  ]}
  data-gg-ready={runtime.ready ? "true" : "false"}
  style={rootStyle}
>
  {#if runtime.model !== null}
    {@const currentModel = runtime.model}
    {@const resolvedAriaLabel = plotLabel({
      ariaLabel: props.ariaLabel,
      labsTitle: runtime.assembled?.labs?.title,
      fallbackLabel: sceneLabel(currentModel.scene),
    })}
    <MarkStrata
      model={currentModel}
      strata={runtime.strata}
      container={root}
      ariaLabel={resolvedAriaLabel}
      interactionMasks={[]}
      {a11yTableOpen}
      onA11yToggle={() => (a11yTableOpen = !a11yTableOpen)}
      onPainted={runtime.notifyPainted}
    />
  {/if}
</div>

<style>
  .gg-plot-root {
    position: relative;
    display: inline-block;
    line-height: 0;
    max-width: 100%;
    container: gg-plot / inline-size;
  }

  .gg-container-width {
    display: block;
    width: 100%;
  }

  .gg-plot-root :global(.gg-stratum) {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .gg-plot-root :global(*) {
      scroll-behavior: auto;
      transition: none !important;
      animation: none !important;
    }
  }
</style>
