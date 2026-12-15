<script lang="ts">
  import { BRAND_MARK_PATHS, BRAND_MARK_VIEWBOX } from "$lib/brand-mark";

  const {
    size = 24,
    class: className = "",
  }: {
    size?: number;
    class?: string;
  } = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={size}
  viewBox={BRAND_MARK_VIEWBOX}
  fill="currentColor"
  aria-hidden="true"
  class={className || undefined}
>
  {#each BRAND_MARK_PATHS as d (d)}
    <path {d} />
  {/each}
</svg>
