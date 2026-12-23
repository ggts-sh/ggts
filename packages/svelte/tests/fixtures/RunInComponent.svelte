<script lang="ts">
  // Runs a function in the context of a component: a server render caches `$derived` only there.
  const { run }: { run: () => void } = $props();
  // svelte-ignore state_referenced_locally
  run();
</script>
