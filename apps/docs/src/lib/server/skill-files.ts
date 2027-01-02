/** Raw Markdown files of `@ggts-sh/skill`, shared by `/llms-full.txt` and `/skill/*`. */
import type { SkillFile } from "$scripts/gen-llms";

const SKILL_DIR = "../../../../../packages/skill/";
const skillSources = import.meta.glob<string>(
  ["../../../../../packages/skill/SKILL.md", "../../../../../packages/skill/references/*.md"],
  { query: "?raw", import: "default", eager: true },
);

/** SKILL.md sorts first because uppercase letters come before lowercase letters. */
export const SKILL_FILES: readonly SkillFile[] = Object.keys(skillSources)
  .toSorted()
  .map((path) => ({ path: path.slice(SKILL_DIR.length), markdown: skillSources[path]! }));
