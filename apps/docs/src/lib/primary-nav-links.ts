import { navigationOwner } from "./catalog/navigation";

export type PrimaryNavLink = {
  readonly label: string;
  readonly href: string;
  readonly active: boolean;
};

/** Primary site chrome links shared by desktop nav and the mobile menu. */
export function primaryNavLinks(path: string): readonly PrimaryNavLink[] {
  const owner = navigationOwner(path);
  return [
    {
      label: "Docs",
      href: "/docs",
      active: owner === "docs",
    },
    {
      label: "Gallery",
      href: "/examples",
      active: path.startsWith("/examples"),
    },
    {
      label: "Themes",
      href: "/themes",
      active: path === "/themes",
    },
    {
      label: "Palettes",
      href: "/palettes",
      active: path === "/palettes" || path.startsWith("/palettes/"),
    },
    {
      label: "Reference",
      href: "/reference",
      active: owner === "reference",
    },
  ];
}
