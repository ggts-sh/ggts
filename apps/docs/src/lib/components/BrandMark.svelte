<script lang="ts">
  import {
    BRAND_MARK_AXES,
    BRAND_MARK_POINTS,
    BRAND_MARK_SIZE,
  } from "$lib/brand-mark";

  const { size = BRAND_MARK_SIZE }: { size?: number } = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={size}
  viewBox={`0 0 ${String(BRAND_MARK_SIZE)} ${String(BRAND_MARK_SIZE)}`}
  fill="currentColor"
  aria-hidden="true"
>
  <path d={BRAND_MARK_AXES} />
  {#each BRAND_MARK_POINTS as point, i (point.cx)}
    <circle {...point} class={{ accent: i === BRAND_MARK_POINTS.length - 1 }} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex-shrink: 0;
  }

  .accent {
    fill: var(--site-accent);
  }
</style>
