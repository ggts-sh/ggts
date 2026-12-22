export function tooltipOverflowCount(input: {
  transient: boolean;
  mode: "exact" | "xy" | "x" | "y";
  groupMemberCount: number;
  displayCount: number;
  shownCount: number;
}): number {
  if (!input.transient) return 0;
  const full =
    input.mode === "x" || input.mode === "y" ? input.groupMemberCount : input.displayCount;
  return Math.max(0, full - input.shownCount);
}
