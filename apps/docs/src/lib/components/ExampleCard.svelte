<script lang="ts">
  /**
   * A gallery example: the preview on a card, and the title. The card has the paper
   * color of the chart, so the labels at the edge of the chart have a margin.
   */
  import { base } from "$app/paths";

  import type { GalleryEntry } from "$lib/catalog/gallery";

  const {
    id,
    title,
    previewPath,
    paper,
    loading = "lazy",
    fetchpriority = "auto",
  }: Pick<GalleryEntry, "id" | "title" | "previewPath" | "paper"> & {
    loading?: "eager" | "lazy";
    fetchpriority?: "high" | "auto";
  } = $props();
</script>

<a href={`${base}/examples/${id}`}>
  <span class="preview" style:background={paper}>
    <img
      src={`${base}${previewPath}`}
      alt=""
      decoding="async"
      {loading}
      {fetchpriority}
    />
  </span>
  <strong>{title}</strong>
</a>

<style>
  a {
    display: grid;
    height: 100%;
    grid-template-rows: auto 1fr;
    overflow: hidden;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
    color: var(--site-ink);
    text-decoration: none;
  }

  .preview {
    display: block;
    aspect-ratio: 8 / 5;
    padding: 0.75rem;
    box-sizing: border-box;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  strong {
    padding: 0.7rem 0.9rem;
    border-top: 1px solid var(--site-control-line);
    font-size: 0.9rem;
    font-weight: 600;
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover {
      border-color: var(--site-accent);
    }
  }
</style>
