<script lang="ts">
  import { Button } from "bits-ui";
  import type { Snippet } from "svelte";

  type Variant = "primary" | "secondary" | "ghost";

  const {
    variant = "secondary",
    class: className = "",
    type = "button",
    disabled = false,
    href,
    onclick,
    children,
  }: {
    variant?: Variant;
    class?: string;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    href?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  } = $props();

  const classes = $derived(
    `ui-button ui-button--${variant}${className === "" ? "" : ` ${className}`}`,
  );
</script>

{#if href !== undefined}
  <Button.Root class={classes} {href}>
    {@render children()}
  </Button.Root>
{:else}
  <Button.Root class={classes} {type} {disabled} {onclick}>
    {@render children()}
  </Button.Root>
{/if}

<style>
  :global(.ui-button) {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    border: 1px solid transparent;
    border-radius: var(--site-radius);
    padding: 0.5rem 0.9rem;
    font: 600 0.875rem/1.2 var(--site-font);
    letter-spacing: -0.01em;
    text-decoration: none;
    cursor: pointer;
    box-shadow: none;
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease,
      opacity 120ms ease,
      transform var(--site-duration-press) var(--site-ease-out);
  }

  :global(.ui-button:focus-visible) {
    outline: 2px solid var(--site-accent);
    outline-offset: 2px;
  }

  :global(.ui-button:disabled),
  :global(.ui-button[aria-disabled="true"]) {
    cursor: not-allowed;
    opacity: 0.45;
  }

  :global(.ui-button:active:not(:disabled):not([aria-disabled="true"])) {
    transform: scale(0.97);
  }

  :global(.ui-button--primary) {
    border-color: var(--site-accent);
    background: var(--site-accent);
    color: var(--site-on-accent);
  }

  @media (hover: hover) and (pointer: fine) {
    :global(
      .ui-button--primary:hover:not(:disabled):not([aria-disabled="true"])
    ) {
      background: color-mix(in srgb, var(--site-accent) 88%, var(--site-ink));
      border-color: color-mix(in srgb, var(--site-accent) 88%, var(--site-ink));
    }

    :global(
      .ui-button--secondary:hover:not(:disabled):not([aria-disabled="true"])
    ) {
      border-color: color-mix(in srgb, var(--site-ink) 22%, var(--site-line));
      background: var(--site-wash);
    }

    :global(
      .ui-button--ghost:hover:not(:disabled):not([aria-disabled="true"])
    ) {
      background: color-mix(in srgb, var(--site-ink) 6%, transparent);
    }
  }

  :global(.ui-button--secondary) {
    border-color: var(--site-control-line);
    background: var(--site-card);
    color: var(--site-ink);
  }

  :global(.ui-button--ghost) {
    border-color: transparent;
    background: transparent;
    color: var(--site-ink);
  }
</style>
