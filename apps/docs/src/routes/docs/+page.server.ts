import { pageIndex } from "$lib/routes";

export const load = () => ({ groups: pageIndex("docs") });
