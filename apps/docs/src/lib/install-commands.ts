/** The commands of an `install` fence. The site and the Markdown feeds use them. */
export const INSTALL_LABEL = "Package manager";

const MANAGERS = [
  { name: "bun", add: "bun add", flags: { "--dev": "--dev", "--exact": "--exact" } },
  { name: "npm", add: "npm install", flags: { "--dev": "--save-dev", "--exact": "--save-exact" } },
  { name: "pnpm", add: "pnpm add", flags: { "--dev": "--save-dev", "--exact": "--save-exact" } },
] as const;

/** `packages` uses the flags of `bun add`: `--dev --exact @ggts-sh/cli`. The first command is Bun. */
export function installCommands(packages: string) {
  return MANAGERS.map(({ name, add, flags }) => ({
    value: name,
    label: name,
    language: "sh",
    code: `${add} ${packages.trim().replaceAll(/--(?:dev|exact)\b/g, (flag) => flags[flag as keyof typeof flags])}`,
  }));
}
