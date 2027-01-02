import { afterEach, describe, expect, it, vi } from "vitest";

import CodeTabs from "$lib/CodeTabs.svelte";
import { codeSwitchHtml, promptCalloutHtml } from "../src/lib/code-block.js";
import CopyCode from "$lib/components/CopyCode.svelte";
import { attachCopyControls } from "../src/lib/copy-controls.js";

import { render } from "./helpers/render.js";

const SURFACES: [string, string, () => HTMLElement][] = [
  [
    "a code block",
    "Copy code",
    () => render(CopyCode, { code: "const a = 1;", language: "ts" }).container,
  ],
  [
    "code tabs",
    "Copy code",
    () =>
      render(CodeTabs, {
        tabs: [
          { label: "One", code: "const a = 1;", language: "ts" },
          { label: "Two", code: "const b = 2;", language: "ts" },
        ],
      }).container,
  ],
  [
    "a prompt callout",
    "Copy prompt",
    () => {
      const node = document.createElement("div");
      node.innerHTML = promptCalloutHtml("const a = 1;");
      document.body.append(node);
      return node;
    },
  ],
];

let detach = (): void => {};

function setup(mount: () => HTMLElement, writeText: (text: string) => Promise<void>) {
  vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
  const root = mount();
  detach = attachCopyControls(root);
  return {
    button: root.querySelector<HTMLButtonElement>('button[aria-label^="Copy"]')!,
    status: root.querySelector('[role="status"]')!,
  };
}

describe("copy controls", () => {
  afterEach(() => {
    detach();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each(SURFACES)("%s reports a copy and then returns to its label", async (_, label, mount) => {
    vi.useFakeTimers();
    const written: string[] = [];
    const { button, status } = setup(mount, (text) => {
      written.push(text);
      return Promise.resolve();
    });
    button.click();
    await vi.waitFor(() => {
      expect(status.textContent).toBe("Copied");
    });
    expect(written).toEqual(["const a = 1;"]);
    expect(button.getAttribute("aria-label")).toBe("Copied");
    await vi.advanceTimersByTimeAsync(2000);
    expect(status.textContent).toBe("");
    expect(button.getAttribute("aria-label")).toBe(label);
  });

  it.each(SURFACES)("%s selects its text without a clipboard", async (_, label, mount) => {
    vi.useFakeTimers();
    const { button, status } = setup(mount, () =>
      Promise.reject(new DOMException("Denied", "NotAllowedError")),
    );
    button.click();
    await vi.waitFor(() => {
      expect(status.textContent).toBe("Clipboard unavailable. Text selected for manual copy.");
    });
    expect(window.getSelection()?.toString()).toBe("const a = 1;");
    expect(button.getAttribute("aria-label")).toBe(label);
    await vi.advanceTimersByTimeAsync(8000);
    expect(status.textContent).toBe("");
  });

  it("stops its timer when the page removes the controls", async () => {
    vi.useFakeTimers();
    const { button, status } = setup(SURFACES[0][2], () => Promise.resolve());
    button.click();
    await vi.waitFor(() => {
      expect(status.textContent).toBe("Copied");
    });
    detach();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("copies the tab that is open", async () => {
    const written: string[] = [];
    const { button } = setup(SURFACES[1][2], (text) => {
      written.push(text);
      return Promise.resolve();
    });
    document.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click();
    await vi.waitFor(() => {
      expect(document.querySelector('[role="tabpanel"]')?.textContent).toContain("const b");
    });
    button.click();
    await vi.waitFor(() => {
      expect(written).toEqual(["const b = 2;"]);
    });
  });

  it("copies the checked radio panel of a switch-code block", async () => {
    const written: string[] = [];
    const { button } = setup(
      () => {
        const node = document.createElement("div");
        node.innerHTML = codeSwitchHtml(
          "lang-test",
          "Language",
          [
            { value: "tsx", label: "React", language: "tsx", code: "const a = 1;" },
            { value: "svelte", label: "Svelte", language: "svelte", code: "const b = 2;" },
          ],
          "language",
        );
        document.body.append(node);
        return node;
      },
      (text) => {
        written.push(text);
        return Promise.resolve();
      },
    );
    const radios = document.querySelectorAll<HTMLInputElement>('input[name="lang-test"]');
    radios[1].checked = true;
    button.click();
    await vi.waitFor(() => {
      expect(written).toEqual(["const b = 2;"]);
    });
  });
});
