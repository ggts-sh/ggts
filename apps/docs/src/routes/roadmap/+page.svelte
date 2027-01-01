<script lang="ts">
  import { CATEGORICAL_SCHEME_NAMES } from "@ggts-sh/spec";
</script>

<article class="prose">
  <h1>Roadmap</h1>
  <p>Work planned for the 1.x releases, in order.</p>
  <ol>
    <li>
      <h2>Web Component, Vue, and Solid</h2>
      <p>
        A <code>&lt;gg-plot&gt;</code> custom element will draw a PortableSpec on
        any page. Vue and Solid adapters will have the same components as React and
        Svelte.
      </p>
    </li>
    <li>
      <h2>Color vision audit</h2>
      <p>
        Simulate color vision deficiency for each of the {CATEGORICAL_SCHEME_NAMES.length}
        categorical palettes, and publish which palettes stay distinct.
      </p>
    </li>
    <li>
      <h2>Online playground</h2>
      <p>A page where a reader edits a chart and sees the result.</p>
    </li>
    <li>
      <h2>More grammar and schema</h2>
      <p>
        New geoms, stats, scales, and schema fields. A spec that is valid
        against <code>/schema/v1.json</code> stays valid.
      </p>
    </li>
  </ol>
</article>

<style>
  ol {
    display: grid;
    gap: 1.75rem;
    margin: 2rem 0 0;
    padding-left: 1.6rem;
  }

  li::marker {
    color: var(--site-muted);
    font: 400 0.95rem var(--site-code-font);
  }

  li h2 {
    margin: 0 0 0.35rem;
    font-size: 1.12rem;
  }

  li p {
    margin: 0;
  }
</style>
