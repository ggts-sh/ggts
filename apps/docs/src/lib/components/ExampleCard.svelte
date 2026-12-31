<script lang="ts">
  /** A gallery example: the preview on a card, and the title. */
  import { base } from "$app/paths";

  const {
    id,
    title,
    previewPath,
    width,
    height,
  }: {
    id: string;
    title: string;
    previewPath: string;
    width: number;
    height: number;
  } = $props();
</script>

<a href={`${base}/examples/${id}`}>
  <span class="preview">
    <img src={`${base}${previewPath}`} alt="" {width} {height} loading="lazy" />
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

  /* The previews have white paper in both modes. */
  .preview {
    display: block;
    aspect-ratio: 8 / 5;
    padding: 0.75rem;
    box-sizing: border-box;
    background: #fff;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  strong {
    padding: 0.7rem 0.9rem;
    border-top: 1px solid var(--site-line);
    font-size: 0.9rem;
    font-weight: 600;
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover {
      border-color: var(--site-accent);
    }
  }
</style>
