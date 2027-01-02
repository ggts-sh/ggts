<script lang="ts">
  /**
   * A gallery tile showing the chart preview on its own paper with a quiet
   * hairline perimeter. Only untitled charts render a compact HTML caption.
   */
  import { base } from "$app/paths";

  import type { GalleryEntry } from "$lib/catalog/gallery";

  const {
    id,
    title,
    previewPath,
    previewWidth,
    previewHeight,
    paper,
    hasEmbeddedTitle = true,
    loading = "lazy",
    fetchpriority = "auto",
  }: Pick<GalleryEntry, "id" | "title" | "previewPath" | "paper"> &
    Partial<
      Pick<GalleryEntry, "previewWidth" | "previewHeight" | "hasEmbeddedTitle">
    > & {
      loading?: "eager" | "lazy";
      fetchpriority?: "high" | "auto";
    } = $props();

  function channelLuminance(byte: number): number {
    const s = byte / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }

  function isDarkHex(hex: string): boolean {
    const clean = hex.startsWith("#") ? hex.slice(1) : hex;
    if (clean.length !== 6) return false;
    const r = channelLuminance(Number.parseInt(clean.slice(0, 2), 16));
    const g = channelLuminance(Number.parseInt(clean.slice(2, 4), 16));
    const b = channelLuminance(Number.parseInt(clean.slice(4, 6), 16));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b <= 0.179;
  }

  const darkPaper = $derived(isDarkHex(paper));
</script>

<a href={`${base}/examples/${id}`} aria-label={title} style:background={paper}>
  <span class="preview" style:background={paper}>
    <img
      src={`${base}${previewPath}`}
      alt=""
      width={previewWidth}
      height={previewHeight}
      decoding="async"
      {loading}
      {fetchpriority}
    />
  </span>
  {#if hasEmbeddedTitle}
    <span class="sr-only">{title}</span>
  {:else}
    <span class={["caption", darkPaper && "caption--dark"]}>{title}</span>
  {/if}
</a>

<style>
  a {
    position: relative;
    display: grid;
    overflow: hidden;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    color: var(--site-ink);
    text-decoration: none;
  }

  .preview {
    display: block;
    padding: 0.65rem;
    box-sizing: border-box;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
  }

  .caption {
    padding: 0 0.65rem 0.6rem;
    color: #1c2026;
    font-size: 0.85rem;
    font-weight: 500;
    line-height: 1.3;
  }

  .caption--dark {
    color: #edebe6;
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover {
      border-color: var(--site-accent);
    }
  }
</style>
