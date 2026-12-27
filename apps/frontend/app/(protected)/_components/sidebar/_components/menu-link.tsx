import Link from "next/link";

import { isCurrentPage } from "../_utilities/is-current-page.ts";
import { menuRow } from "./menu-row.ts";

import type { SidebarItem } from "../sidebar.tsx";

interface MenuLinkProps {
  currentPath: string;
  item: SidebarItem;
  onClick: () => void;
}

/** A page in one of the sidebar's menus. */
export function MenuLink({
  currentPath,
  item: { href, icon, label },
  onClick,
}: MenuLinkProps) {
  const isCurrent = isCurrentPage(currentPath, href);

  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={isCurrent ? "page" : undefined}
      className={menuRow({ isCurrent })}
    >
      {icon}
      {label}
    </Link>
  );
}
