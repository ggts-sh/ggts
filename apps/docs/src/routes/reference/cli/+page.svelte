<script lang="ts">
  import { base } from "$app/paths";

  import CopyCode from "$lib/components/CopyCode.svelte";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<article class="cli-reference prose" aria-labelledby="cli-heading">
  <h1 id="cli-heading">Command-line reference</h1>
  <p>
    <code>ggts check</code> reads a spec and reports its errors, warnings, and
    hints. <code>ggts render</code> does the same and writes the chart as SVG.
  </p>

  <h2 id="install">Install</h2>
  <p>
    The command is in the package <code>@ggts-sh/cli</code>. The React and
    Svelte packages do not contain it.
  </p>
  <CopyCode language="bash" code="npm install -g @ggts-sh/cli" />

  <h2 id="input-and-output">Input and output</h2>
  <p>Name a JSON file, or send the spec on stdin. The SVG goes to stdout.</p>
  <CopyCode
    language="bash"
    code="ggts render spec.json > chart.svg 2> diagnostics.jsonl"
  />
  <p>
    Each error, warning, and hint is a line of JSON on stderr with a
    <code>code</code>. The <code>kind</code> of a hint is <code>advisory</code>.
    <a href={`${base}/guide/errors`}>Diagnostics</a> lists the codes.
  </p>

  <h2 id="options">Options</h2>
  <dl class="cli-options">
    {#each data.options as option (option.flag)}
      <div>
        <dt id={option.anchor}>
          <code
            >{option.flag}{option.value === "" ? "" : ` ${option.value}`}</code
          >
        </dt>
        <dd>
          <p>{option.description}.</p>
          {#if option.aliases.length > 0}
            <p>Alias: <code>{option.aliases.join(", ")}</code>.</p>
          {/if}
          {#if option.detail !== undefined}
            <p><code>{option.detail}</code></p>
          {/if}
        </dd>
      </div>
    {/each}
  </dl>

  <h2 id="exit-codes">Exit codes</h2>
  <dl class="exit-codes">
    <div>
      <dt>0</dt>
      <dd>The chart has no error.</dd>
    </div>
    <div>
      <dt>1</dt>
      <dd>The spec is valid, and the render failed.</dd>
    </div>
    <div>
      <dt>2</dt>
      <dd>An option, a file, or the JSON is wrong.</dd>
    </div>
    <div>
      <dt>3</dt>
      <dd>The spec is not valid.</dd>
    </div>
  </dl>
</article>

<style>
  .cli-options,
  .exit-codes {
    margin: 1.5rem 0;
  }

  .cli-options > div,
  .exit-codes > div {
    display: grid;
    grid-template-columns: minmax(8rem, 0.35fr) minmax(0, 1fr);
    padding: 0.5rem 0;
    gap: 1rem;
  }

  dt,
  dd,
  dd p {
    margin: 0;
  }

  dd p + p {
    margin-top: 0.5rem;
  }

  .cli-reference :global(.cli-command code) {
    white-space: pre;
  }

  @media (max-width: 40rem) {
    .cli-options > div,
    .exit-codes > div {
      grid-template-columns: 1fr;
      gap: 0.5rem;
    }
  }
</style>
