<script lang="ts">
  /**
   * <GuideColorsteps> — declaration-only colorsteps-guide layer for <GGPlot>
   * (#659 slice 6). Binned-legend presentation for one aesthetic.
   *
   * Host interaction: `focus` and `filter` opt this channel into legend
   * emphasis / data-changing checkboxes for binned colorsteps. They are NOT
   * PortableSpec fields — stripped before guideColorsteps() and registered as
   * host layer kinds `legendFocus` / `legendFilter`. Focus- or filter-only
   * children do not force a guides entry, so a continuous colour scale keeps
   * its default colorbar diagnostic and sequential colour stays a ramp.
   * Emits NO markup.
   */
  import { guideColorsteps, type ColorstepsGuideOptions } from "@ggts-sh/spec";

  import type { LegendFocusInput } from "../interaction/interaction.js";
  import type { LegendFilterInput } from "../legend/filter.js";
  import {
    isLegendFilterPropEnabled,
    type LegendFilterLayerValue,
  } from "../legend/resolve-legend-filter.js";
  import {
    isLegendFocusPropEnabled,
    type LegendFocusLayerValue,
  } from "../legend/resolve-legend-focus.js";
  import {
    createPlotLayer,
    definedProps,
  } from "../layers/plot-layer.svelte.js";
  import {
    splitChannel,
    type NonPositionGuideChannel,
  } from "./factory.svelte.js";

  type Props = ColorstepsGuideOptions & {
    channel: NonPositionGuideChannel;
    /** Opt this channel into binned legend preview, focus, and linked emphasis. */
    focus?: LegendFocusInput;
    /** Opt this channel into data-changing binned legend filtering. */
    filter?: LegendFilterInput;
  };

  const props: Props = $props();

  createPlotLayer("guides", () => {
    const defined = definedProps(props) as Props;
    const { focus: _focus, filter: _filter, ...withoutHost } = defined;
    const { channel, options } = splitChannel(withoutHost);
    // Focus/filter-only: do not force type:"colorsteps" (breaks continuous scales).
    if (
      Object.keys(options).length === 0 &&
      (isLegendFocusPropEnabled(defined.focus) ||
        isLegendFilterPropEnabled(defined.filter))
    ) {
      return {};
    }
    return { [channel]: guideColorsteps(options) };
  });

  createPlotLayer("legendFocus", (): LegendFocusLayerValue => {
    const defined = definedProps(props) as Props;
    const focus = defined.focus;
    if (!isLegendFocusPropEnabled(focus)) return null;
    return {
      channel: defined.channel,
      input: focus === true ? true : focus,
      markPreview: true,
    };
  });

  createPlotLayer("legendFilter", (): LegendFilterLayerValue => {
    const defined = definedProps(props) as Props;
    const filter = defined.filter;
    if (!isLegendFilterPropEnabled(filter)) return null;
    return {
      channel: defined.channel,
      input: filter === true ? true : filter,
    };
  });
</script>
