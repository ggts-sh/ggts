<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * One slice of the chrome text of a scene. The text is parsed one time.
   * After that, an update keeps the elements and writes only what differs,
   * because new elements for each update are slower. `markup` must be
   * text from core's sceneChromeSVG, which escapes each value.
   */
  import { onMount, untrack } from "svelte";

  import { updateMarkup } from "@ggts-sh/core/svg-live";

  import { trusted } from "./batch-presentation.svelte.js";

  const { markup }: { markup: string } = $props();

  const first = trusted(untrack(() => markup));
  // The policy gives an object, thus make a text of it.
  let shown = `${first}`;
  let group: SVGGElement;

  /** A browser writes some characters of a text without the escape of core. */
  const plain = (html: string) =>
    html.replaceAll("&quot;", '"').replaceAll("&nbsp;", "\u00A0");

  onMount(() => {
    if (group.firstChild?.nodeType !== Node.COMMENT_NODE) return;
    group.firstChild.remove();
    group.lastChild?.remove();
    // Svelte keeps HTML from the server that differs. A browser writes `<a/>` as `<a></a>`.
    const written = markup.replaceAll(/<(\w+)([^>]*)\/>/g, "<$1$2></$1>");
    if (plain(group.innerHTML) !== plain(written)) {
      group.replaceChildren();
      updateMarkup(group, "", markup);
    }
    shown = markup;
  });

  $effect(() => {
    updateMarkup(group, shown, markup);
    shown = markup;
  });
</script>

<g bind:this={group}>{@html first}</g>
