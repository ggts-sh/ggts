<script lang="ts">
  import { base } from "$app/paths";
  import {
    exampleSourceHeading,
    exampleSourceTabs,
  } from "$scripts/example-source-tabs";

  import CodeTabs from "$lib/CodeTabs.svelte";
  import { galleryCatalog, toGalleryEntry } from "$lib/catalog/gallery";
  import ExampleCard from "$lib/components/ExampleCard.svelte";
  import ExampleLiveFrame from "$lib/components/ExampleLiveFrame.svelte";
  import { EXAMPLES } from "$lib/examples-manifest";
  import {
    rankRelatedExamples,
    serializeGalleryFilter,
  } from "$lib/gallery-filter";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const frameWidth = $derived(data.entry.vrWidth ?? 640);
  const frameHeight = $derived(data.entry.vrHeight ?? 400);
  /** Named theme only — object-form overrides skip the marks-only dark remap. */
  const themeName = $derived(
    typeof data.spec.theme === "string" ? data.spec.theme : undefined,
  );
  const galleryEntries = galleryCatalog(EXAMPLES);
  const related = $derived(
    rankRelatedExamples(
      data.entry.id,
      galleryEntries.some((entry) => entry.id === data.entry.id)
        ? galleryEntries
        : [...galleryEntries, toGalleryEntry(data.entry)],
    ),
  );
  const task = $derived(data.entry.task);
  const taskHref = $derived(
    `${base}/examples?${serializeGalleryFilter({ query: "", task, tag: "" }).toString()}`,
  );
  const tabs = $derived(
    exampleSourceTabs({
      svelteSource: data.svelteSource,
      specSource: data.specSource,
      spec: data.spec,
      reactSource: data.reactSource,
    }),
  );
  const codeHeading = $derived(exampleSourceHeading(data.reactSource !== null));
</script>

<article class="example-page">
  <header class="example-prose example-heading">
    <p class="crumbs">
      <a href={`${base}/examples`}>Gallery</a> / <a href={taskHref}>{task}</a>
    </p>
    <h1>{data.entry.title}</h1>
    {#if data.entry.description.trim() !== ""}
      <p class="proof">{data.entry.description}</p>
    {/if}
  </header>

  {#if data.entry.journey?.pointer || data.entry.journey?.keyboard || data.entry.journey?.touch}
    <section class="example-prose try-it" aria-labelledby="try-it-heading">
      <h2 id="try-it-heading">Interaction</h2>
      <dl>
        {#if data.entry.journey.pointer}
          <div>
            <dt>Pointer</dt>
            <dd>{data.entry.journey.pointer}</dd>
          </div>
        {/if}
        {#if data.entry.journey.keyboard}
          <div>
            <dt>Keyboard</dt>
            <dd>{data.entry.journey.keyboard}</dd>
          </div>
        {/if}
        {#if data.entry.journey.touch}
          <div>
            <dt>Touch</dt>
            <dd>{data.entry.journey.touch}</dd>
          </div>
        {/if}
      </dl>
    </section>
  {/if}

  {#key data.entry.id}
    <ExampleLiveFrame
      exampleId={data.entry.id}
      preview={data.preview}
      title={data.entry.title}
      width={frameWidth}
      height={frameHeight}
      fullWidth={data.entry.journey?.fullWidth ?? false}
      {themeName}
    />
  {/key}

  <section
    class="example-prose code-section"
    aria-labelledby="example-code-heading"
  >
    <h2 id="example-code-heading">{codeHeading}</h2>
    <CodeTabs {tabs} />
  </section>

  <section
    class="example-prose implementation"
    aria-labelledby="implementation-heading"
  >
    <h2 id="implementation-heading">Details</h2>
    <dl>
      <div>
        <dt>Task</dt>
        <dd>{task}</dd>
      </div>
      <div>
        <dt>Source</dt>
        <dd><code>{data.entry.id}</code></dd>
      </div>
      <div>
        <dt>Rendering</dt>
        <dd>
          {data.entry.tags.includes("canvas")
            ? "Canvas marks with SVG chrome"
            : "SVG"}
        </dd>
      </div>
      <div>
        <dt>Techniques</dt>
        <dd><p class="tags">{data.entry.tags.join(" · ")}</p></dd>
      </div>
    </dl>
    {#if data.entry.journey?.references && data.entry.journey.references.length > 0}
      <nav class="references" aria-label="Related interaction reference">
        <span>Reference:</span>
        {#each data.entry.journey.references as reference, index (reference.href)}
          {#if index > 0}<span aria-hidden="true"> · </span>{/if}
          <a href={`${base}${reference.href}`}>{reference.label}</a>
        {/each}
      </nav>
    {/if}
  </section>

  <section class="example-prose related" aria-labelledby="related-heading">
    <div class="section-heading">
      <h2 id="related-heading">More examples</h2>
      <a href={`${base}/examples`}>All {galleryEntries.length}</a>
    </div>
    <ul>
      {#each related as { id, title, previewPath, previewWidth, previewHeight, paper, hasEmbeddedTitle } (id)}
        <li>
          <ExampleCard
            {id}
            {title}
            {previewPath}
            {previewWidth}
            {previewHeight}
            {paper}
            {hasEmbeddedTitle}
          />
        </li>
      {/each}
    </ul>
  </section>
</article>

<style>
  .example-prose {
    max-width: 68rem;
  }

  .example-heading {
    max-width: 52rem;
  }

  .crumbs {
    margin: 0 0 1.5rem;
    color: var(--site-muted);
    font: 400 0.78rem/1.6 var(--site-code-font);
  }

  .crumbs a {
    color: inherit;
  }

  h1 {
    margin: 0 0 0.75rem;
  }

  h2 {
    margin: 0;
  }

  .proof {
    max-width: 40rem;
    margin: 0;
    color: var(--site-muted);
    font-size: 1rem;
    line-height: 1.45;
  }

  .try-it {
    margin-top: 2rem;
  }

  .try-it h2 {
    margin: 0 0 0.75rem;
    font-size: 1.12rem;
  }

  .try-it dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin: 0;
  }

  .try-it dt {
    font-weight: 600;
  }

  .try-it dd {
    margin: 0.25rem 0 0;
    color: var(--site-muted);
  }

  .code-section,
  .implementation,
  .related {
    margin-top: 3.5rem;
  }

  .section-heading {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1.5rem;
  }

  .code-section :global(.code-tabs) {
    margin-top: 1rem;
  }

  .implementation {
    display: grid;
    grid-template-columns: minmax(14rem, 0.6fr) minmax(0, 1.4fr);
    gap: 1rem 2rem;
  }

  .implementation dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
    margin: 0;
  }

  .implementation dt {
    color: var(--site-muted);
    font-size: 0.85rem;
  }

  .implementation dd {
    margin: 0.25rem 0 0;
  }

  .references {
    grid-column: 2;
    color: var(--site-muted);
    font-size: 0.9rem;
  }

  .related ul {
    display: grid;
    align-items: start;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin: 1rem 0 0;
    padding: 0;
    list-style: none;
  }

  @media (max-width: 48rem) {
    .try-it dl,
    .implementation,
    .implementation dl,
    .related ul {
      grid-template-columns: 1fr;
    }

    .references {
      grid-column: 1;
    }
  }
</style>
