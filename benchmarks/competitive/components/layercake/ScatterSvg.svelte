<script>
  import { getLayerCakeContext } from "layercake";

  const k = getLayerCakeContext();
</script>

{#each k.data as d}
  <circle
    cx={k.xGet(d)}
    cy={k.yGet(d)}
    r={1.5}
    fill={k.zGet(d)}
    fill-opacity={0.7}
  />
{/each}
