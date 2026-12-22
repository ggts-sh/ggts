<script lang="ts">
  import type { Scene } from "@ggts-sh/core";
  import { STRIP_BAND } from "@ggts-sh/core";

  const {
    scene,
    gridBounds,
    ink,
  }: {
    scene: Scene;
    gridBounds: { left: number; top: number; bottom: number };
    ink: string;
  } = $props();
</script>

{#if scene.theme.yTitlePosition === "top"}
  {@const topStripBand = Math.max(
    0,
    ...scene.panels.map((panel) =>
      panel.strip !== "" &&
      panel.showStrip !== false &&
      (panel.stripPosition ?? "top") === "top"
        ? (panel.stripBand ?? STRIP_BAND)
        : 0,
    ),
  )}
  <text
    class="gg-axis-title"
    x={gridBounds.left}
    y={gridBounds.top - topStripBand - 8}
    text-anchor="start"
    fill={ink}
    font-size={scene.axes.y.titleSize ?? scene.theme.axisTitleSize}
    font-weight={scene.theme.axisTitleWeight}>{scene.axes.y.title}</text
  >
{:else}
  <text
    class="gg-axis-title"
    transform={`translate(${Math.max((scene.axes.y.titleSize ?? scene.theme.axisTitleSize) / 2, gridBounds.left - (scene.axes.y.titleOffset ?? 32))},${(gridBounds.top + gridBounds.bottom) / 2}) rotate(-90)`}
    text-anchor="middle"
    fill={ink}
    font-size={scene.axes.y.titleSize ?? scene.theme.axisTitleSize}
    font-weight={scene.theme.axisTitleWeight}>{scene.axes.y.title}</text
  >
{/if}
