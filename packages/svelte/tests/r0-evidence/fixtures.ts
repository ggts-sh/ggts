/**
 * Shared R0 interaction evidence fixtures and pointer helpers.
 * Production-neutral; used only by r0-evidence/* suites.
 */
export const rows = [
  { id: "a", x: 1, y: 10, group: "one" },
  { id: "b", x: 2, y: 20, group: "two" },
  { id: "c", x: 3, y: 15, group: "one" },
];
export const size = { width: 480, height: 320 };

export function pointEvent(
  capture: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  x: number,
  y: number,
  pointerType = "mouse",
  pointerId = 1,
): PointerEvent {
  const rect = capture.getBoundingClientRect();
  const event = new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: rect.left + (x / size.width) * rect.width,
    clientY: rect.top + (y / size.height) * rect.height,
    pointerId,
    pointerType,
  });
  capture.dispatchEvent(event);
  return event;
}

export async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

export function dragArea(
  container: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
): void {
  const capture = container.querySelector(".gg-capture")!;
  pointEvent(capture, "pointerdown", from.x, from.y);
  pointEvent(capture, "pointermove", to.x, to.y);
  pointEvent(capture, "pointerup", to.x, to.y);
}
