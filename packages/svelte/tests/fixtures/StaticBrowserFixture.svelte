<script lang="ts">
  import type { RenderModel } from "@ggts-sh/core";
  import type { PortableSpec } from "@ggts-sh/spec";

  import { GeomPoint, GGPlotStatic, Labs } from "../../src/lib/index.js";

  const {
    data,
    width = 480,
    height = 320,
    canvas = false,
    wrapperWidth,
    onrender,
  }: {
    data: readonly Record<string, string | number>[];
    width?: number | "container";
    height?: number;
    canvas?: boolean;
    wrapperWidth?: number;
    onrender?: (model: RenderModel, spec: PortableSpec) => void;
  } = $props();

  let plot = $state<ReturnType<typeof GGPlotStatic>>();

  export function resetScales(): void {
    plot?.resetScales();
  }
</script>

<div style={wrapperWidth === undefined ? undefined : `width:${wrapperWidth}px`}>
  <GGPlotStatic
    bind:this={plot}
    {data}
    aes={{ x: "x", y: "y", color: "cls" }}
    {width}
    {height}
    {onrender}
  >
    <GeomPoint size={3} render={canvas ? "canvas" : "svg"} />
    <Labs title="Static Browser Plot" />
  </GGPlotStatic>
</div>
