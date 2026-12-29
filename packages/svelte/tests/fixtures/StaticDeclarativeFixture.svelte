<script lang="ts">
  import type { Component } from "svelte";
  import {
    CoordFlip,
    FacetWrap,
    GeomPoint,
    Labs,
    ScaleXContinuous,
    ThemeMinimal,
  } from "../../src/lib/index.js";

  const {
    Plot,
    data,
    flipped = false,
    faceted = false,
    ariaLabel,
  }: {
    Plot: Component<any>;
    data: readonly Record<string, string | number>[];
    flipped?: boolean;
    faceted?: boolean;
    ariaLabel?: string;
  } = $props();
</script>

<Plot
  {data}
  aes={{ x: "x", y: "y", color: "g" }}
  width={480}
  height={320}
  {ariaLabel}
>
  <GeomPoint size={3} />
  <ScaleXContinuous name="X axis" />
  <Labs title="Declarative Title" subtitle="Sub" caption="Cap" y="Y axis" />
  <ThemeMinimal />
  {#if flipped}
    <CoordFlip />
  {/if}
  {#if faceted}
    <FacetWrap field="g" />
  {/if}
</Plot>
