<script lang="ts">
  /** The `Copy prompt` action beside a primary action. */
  import { base } from "$app/paths";

  import { CHECK_ICON_SVG, COPY_ICON_SVG } from "$lib/copy-icons";
  import { CopyText } from "$lib/copy-text.svelte";

  import UiButton from "./UiButton.svelte";

  const { prompt }: { prompt: string } = $props();

  const copyText = new CopyText();
</script>

<UiButton onclick={() => copyText.copy(Promise.resolve(prompt))}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- repository-owned icon -->
  {@html copyText.status === "copied" ? CHECK_ICON_SVG : COPY_ICON_SVG}
  Copy prompt
</UiButton>
<p role="status">
  {#if copyText.status === "copied"}Copied{:else if copyText.status === "failed"}
    Copy failed. The <a href={`${base}/guide/agents`}>agent guide</a> has a prompt.
  {/if}
</p>

<style>
  p {
    margin: 0;
    align-self: center;
    color: var(--site-muted);
    font-size: 0.85rem;
  }
</style>
