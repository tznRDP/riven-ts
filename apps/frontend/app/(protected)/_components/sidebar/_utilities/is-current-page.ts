/**
 * Whether a link leads to the page that's open, or to the one it's a part of:
 * the settings are open on `/settings/general` too.
 */
export const isCurrentPage = (currentPath: string, href: string) =>
  currentPath === href || (href !== "/" && currentPath.startsWith(`${href}/`));
