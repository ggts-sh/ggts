import { pageIndex } from "$lib/routes";

/** One list in the order of the sidebar. */
export const load = () => ({
  groups: [{ entries: pageIndex("reference").flatMap((group) => group.entries) }],
});
