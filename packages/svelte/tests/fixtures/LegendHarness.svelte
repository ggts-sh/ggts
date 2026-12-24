<script lang="ts">
  import type { Scene, SceneLegend, ThemeTokens } from "@ggts-sh/core";
  import { fromPartial } from "@total-typescript/shoehorn";

  import SceneView from "../../src/lib/scene/SceneView.svelte";

  const {
    legend,
    theme,
  }: {
    legend: SceneLegend;
    theme: ThemeTokens;
  } = $props();

  const scene: Scene = $derived(
    fromPartial({
      width: 320,
      height: 240,
      title: "",
      subtitle: "",
      caption: "",
      axes: { x: { title: "" }, y: { title: "" } },
      panels: [],
      batches: [],
      legends: [legend],
      theme,
    }),
  );
</script>

<SceneView {scene} mode="chrome-top" />
