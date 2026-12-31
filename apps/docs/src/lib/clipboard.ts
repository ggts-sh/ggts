function selectText(node: Node): void {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(node);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export async function copyText(text: string, fallbackNode: Node): Promise<"copied" | "manual"> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    selectText(fallbackNode);
    return "manual";
  }
}
