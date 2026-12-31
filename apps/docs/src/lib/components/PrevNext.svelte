<script lang="ts">
  import { base } from "$app/paths";

  import { neighbors } from "$lib/catalog/navigation";

  const { path }: { path: string } = $props();

  const { previous, next } = $derived(neighbors(path));
</script>

{#if previous !== undefined || next !== undefined}
  <nav class="prev-next" aria-label="Previous and next pages">
    {#if previous !== undefined}
      <a class="previous" href={`${base}${previous.path}`}>
        <span>Previous</span>
        <strong>{previous.label}</strong>
      </a>
    {:else}<span></span>{/if}
    {#if next !== undefined}
      <a class="next" href={`${base}${next.path}`}>
        <span>Next</span>
        <strong>{next.label}</strong>
      </a>
    {/if}
  </nav>
{/if}
