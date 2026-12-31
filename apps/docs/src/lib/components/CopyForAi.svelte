<script lang="ts">
  /** Copies the Markdown copy of a page, and links to it. */
  import { CHECK_ICON_SVG, COPY_ICON_SVG } from "$lib/copy-icons";
  import { CopyText } from "$lib/copy-text.svelte";

  const { href }: { href: string } = $props();

  const copyText = new CopyText();

  async function pageText(): Promise<string> {
    const response = await fetch(href);
    if (!response.ok) throw new Error(`${href}: ${String(response.status)}`);
    return response.text();
  }
</script>

<div class="copy-for-ai">
  <button type="button" onclick={() => copyText.copy(pageText())}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- repository-owned icon -->
    {@html copyText.status === "copied" ? CHECK_ICON_SVG : COPY_ICON_SVG}
    Copy for AI
  </button>
  <a {href} data-sveltekit-reload>Markdown</a>
  <p role="status">
    {#if copyText.status === "copied"}Copied{:else if copyText.status === "failed"}Copy
      failed. Open the Markdown page.{/if}
  </p>
</div>

<style>
  .copy-for-ai {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 1rem;
    margin-bottom: 0.5rem;
    font-size: 0.82rem;
  }

  button,
  a {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    color: var(--site-muted);
    font-weight: 500;
  }

  button {
    gap: 0.4rem;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    font: inherit;
    font-weight: 500;
    transition: transform var(--site-duration-press) var(--site-ease-out);
  }

  button:active {
    transform: scale(0.97);
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover,
    a:hover {
      color: var(--site-ink);
    }
  }

  p {
    margin: 0;
    color: var(--site-muted);
  }
</style>
