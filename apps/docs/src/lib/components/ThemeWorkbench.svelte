<script lang="ts">
  /**
   * The dialog of the Themes page: the live chart, a theme, a palette, and the
   * code for the two. The chart code loads when the dialog opens the first time.
   */
  import { CATEGORICAL_PALETTES, THEME_OPTIONS } from "$lib/catalog/themes";
  import CodeTabs from "$lib/CodeTabs.svelte";
  import { themeSnippets } from "$lib/theme-specimens/snippets";

  type Theme = (typeof THEME_OPTIONS)[number];

  const {
    papers,
  }: {
    /** The paper color of each theme, for the space around the chart. */
    papers: Readonly<Record<string, string>>;
  } = $props();

  let dialog = $state<HTMLDialogElement>();
  let trigger: HTMLElement | undefined;
  let theme = $state<Theme>();
  let scheme = $state<Theme["scheme"]>("observable10");
  let Chart = $state<typeof import("./ThemeWorkbenchChart.svelte").default>();

  /** Selects a theme and the palette of that theme. */
  function choose(name: string): void {
    theme = THEME_OPTIONS.find((option) => option.name === name)!;
    scheme = theme.scheme;
  }

  export function open(name: string, from: HTMLElement): void {
    trigger = from;
    choose(name);
    dialog?.showModal();
    void import("./ThemeWorkbenchChart.svelte").then((module) => {
      Chart = module.default;
    });
  }

  /** A text selection that ends on the backdrop does not close the dialog. */
  let pressedBackdrop = false;

  function closeFromBackdrop(event: MouseEvent): void {
    if (pressedBackdrop && event.target === dialog) dialog?.close();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="theme-workbench-heading"
  onpointerdown={(event) => {
    pressedBackdrop = event.target === dialog;
  }}
  onclick={closeFromBackdrop}
  onclose={() => trigger?.focus()}
>
  {#if theme !== undefined}
    <div class="panel">
      <header>
        <h2 id="theme-workbench-heading">{theme.label}</h2>
        <button type="button" onclick={() => dialog?.close()}>Close</button>
      </header>
      <div class="body">
        <div class="chart" style:background={papers[theme.name]}>
          <div class="plot">
            {#if Chart !== undefined}
              <Chart theme={theme.name} {scheme} />
            {/if}
          </div>
        </div>
        <div class="choices">
          <div class="selects">
            <div>
              <label for="workbench-theme">Theme</label>
              <select
                id="workbench-theme"
                value={theme.name}
                onchange={(event) => {
                  choose(event.currentTarget.value);
                }}
              >
                {#each THEME_OPTIONS as option (option.name)}
                  <option value={option.name}>{option.label}</option>
                {/each}
              </select>
            </div>
            <div>
              <label for="workbench-palette">Palette</label>
              <select id="workbench-palette" bind:value={scheme}>
                {#each CATEGORICAL_PALETTES as palette (palette.name)}
                  <option value={palette.name}>{palette.label}</option>
                {/each}
              </select>
            </div>
          </div>
          <CodeTabs tabs={themeSnippets(theme.name, scheme)} height="28.5rem" />
        </div>
      </div>
    </div>
  {/if}
</dialog>

<style>
  dialog {
    width: min(74rem, calc(100vw - 2rem));
    max-width: none;
    max-height: calc(100dvh - 2rem);
    padding: 0;
    overflow: auto;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-paper);
    color: var(--site-ink);
    box-shadow: 0 18px 60px color-mix(in srgb, #000 24%, transparent);
    overscroll-behavior: contain;
  }

  dialog::backdrop {
    background: color-mix(in srgb, #000 45%, transparent);
  }

  .panel {
    padding: 0 1.25rem 1.25rem;
  }

  header {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    min-height: 3.5rem;
    background: var(--site-paper);
    align-items: center;
    justify-content: space-between;
  }

  h2 {
    margin: 0;
    font-size: 1.3rem;
  }

  header button {
    min-width: 44px;
    min-height: 44px;
    border: 0;
    background: transparent;
    color: var(--site-muted);
    cursor: pointer;
    font: 600 0.9rem/1.2 var(--site-font);
  }

  .body {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 6fr);
    gap: 1.25rem;
  }

  .chart {
    position: relative;
    min-width: 0;
    min-height: 23rem;
    overflow: hidden;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
  }

  .plot {
    position: absolute;
    inset: 0.75rem 0.6rem 0.4rem;
  }

  .choices {
    min-width: 0;
  }

  .choices :global(.code-block) {
    margin: 1rem 0 0;
  }

  .selects {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  label {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.82rem;
    font-weight: 600;
  }

  select {
    width: 100%;
    min-height: 44px;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-card);
    color: var(--site-ink);
    font: 400 1rem/1.3 var(--site-font);
  }

  @media (max-width: 56rem) {
    .body {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 42rem) {
    dialog {
      width: calc(100vw - 1rem);
      max-height: calc(100dvh - 1rem);
    }

    .panel {
      padding-inline: 0.75rem;
    }
  }
</style>
