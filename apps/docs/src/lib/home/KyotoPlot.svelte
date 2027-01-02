<script lang="ts">
  import { GGPlot, registerAll } from "@ggts-sh/svelte";

  import { kyotoChart } from "./kyoto-chart";

  registerAll();

  const {
    narrow = false,
    width,
    height,
  }: {
    narrow?: boolean;
    width: number;
    height: number;
  } = $props();

  const spec = $derived(kyotoChart({ narrow }));
</script>

<GGPlot
  {spec}
  {width}
  {height}
  inspect={{ mode: "xy", pin: true, maxDistance: 24 }}
  ariaLabel="Kyoto cherry-blossom full-bloom date, 812 to 2026"
/>
