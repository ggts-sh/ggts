<script>
  import { line as d3line } from "d3-shape";
  import { getLayerCakeContext } from "layercake";

  const k = getLayerCakeContext();

  // Group rows by series, then compute one path `d` per series from the
  // LayerCake getters. One $derived reruns when the data or a scale changes.
  const grouped = $derived.by(() => {
    const bySeries = new Map();
    for (const d of k.data) {
      let pts = bySeries.get(d.series);
      if (pts === undefined) {
        pts = [];
        bySeries.set(d.series, pts);
      }
      pts.push(d);
    }
    const gen = d3line()
      .x((d) => k.xGet(d))
      .y((d) => k.yGet(d));
    return [...bySeries.entries()].map(([series, pts]) => ({
      series,
      color: pts[0].color,
      d: gen(pts),
    }));
  });
</script>

{#each grouped as g (g.series)}
  <path d={g.d} stroke={g.color} fill="none" stroke-width={1.5} />
{/each}
