<script lang="ts">
  import { base } from "$app/paths";

  import { codeSwitchHtml } from "$lib/code-block";
  import CopyCode from "$lib/components/CopyCode.svelte";
  import { INSTALL_LABEL, installCommands } from "$lib/install-commands";
  import { attachSwitches } from "$lib/switch-controls";

  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const installHtml = codeSwitchHtml(
    "cli-install",
    INSTALL_LABEL,
    installCommands("--dev --exact @ggts-sh/cli @ggts-sh/skill"),
    "install",
  );
</script>

<article
  class="cli-reference prose"
  aria-labelledby="cli-heading"
  {@attach attachSwitches}
>
  <h1 id="cli-heading">Command-line reference</h1>
  <p>
    <code>ggts check</code> reads a spec and reports its errors, warnings, and
    hints. <code>ggts render</code> does the same and writes the chart as SVG.
  </p>

  <h2 id="install">Install</h2>
  <p>
    Install <code>@ggts-sh/cli</code> and <code>@ggts-sh/skill</code> as exact local
    dev dependencies so the CLI and skill stay at the same version. The React and
    Svelte packages do not include the CLI.
  </p>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- generated from static package names via codeSwitchHtml -->
  {@html installHtml}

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
