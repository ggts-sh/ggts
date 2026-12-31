<script lang="ts">
  import { codeBlockHtml } from "$lib/code-block";

  const {
    code,
    language = "",
    title,
  }: {
    code: string;
    language?: string;
    /** File name or label above the code. */
    title?: string;
  } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- code-block.ts escapes the source and the title -->
{@html codeBlockHtml(code, language, title)}
