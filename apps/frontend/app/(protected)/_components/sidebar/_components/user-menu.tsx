"use client";

import { cn } from "cn";
import { LogIn, LogOut } from "lucide-react";
import { useState } from "react";

import { logout } from "#app/(protected)/_actions/logout.action.ts";
import { Popover, PopoverTrigger } from "#components/_ui/popover.tsx";
import { Separator } from "#components/_ui/separator.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "#components/_ui/tooltip.tsx";
import { ThemeSwitcher } from "#components/theme-switcher/theme-switcher.tsx";

import { useMenu } from "../_hooks/use-menu.ts";
import { isCurrentPage } from "../_utilities/is-current-page.ts";
import { MenuContent } from "./menu-content.tsx";
import { MenuLink } from "./menu-link.tsx";
import { menuRow } from "./menu-row.ts";
import { UserAvatar } from "./user-avatar.tsx";

import type { User } from "#lib/auth/types.ts";
import type { SidebarItem } from "../sidebar.tsx";

interface UserMenuProps {
  currentPath: string;
  items: readonly SidebarItem[];
  user: User | undefined;
}

const loginItem = {
  href: "/login",
  icon: <LogIn />,
  label: "Login",
} as const satisfies SidebarItem;

/**
 * The user's picture, which opens a menu with what isn't needed all the time:
 * their profile, the pages for admins, the themes and the way out.
 */
export function UserMenu({ currentPath, items, user }: UserMenuProps) {
  const { close, isOpen, setIsOpen } = useMenu(currentPath);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const pages = user ? items.filter((item) => !item.hidden) : [loginItem];
  const isPageOpen = pages.some(({ href }) => isCurrentPage(currentPath, href));

  return (
    // As a modal, a click beside the menu only closes it, whatever is under it
    <Popover modal open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip open={isTooltipOpen && !isOpen} onOpenChange={setIsTooltipOpen}>
        <TooltipTrigger
          asChild
          // The button gets the focus back when the menu closes, which would
          // open its tooltip even with the mouse somewhere else
          onFocus={(event) => {
            if (!event.currentTarget.matches(":focus-visible")) {
              event.preventDefault();
            }
          }}
        >
          <PopoverTrigger
            aria-label="User menu"
            className={cn(
              `
                group/user-menu flex size-10 items-center justify-center
                rounded-md transition-colors
                hover:bg-accent/80
              `,
              isPageOpen && "bg-accent",
            )}
          >
            <UserAvatar
              user={user}
              className="
                ring-primary ring-offset-2 ring-offset-background
                transition-shadow
                group-aria-expanded/user-menu:ring-2
              "
            />
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">
          <p className="font-medium">{user?.name ?? "Guest"}</p>
        </TooltipContent>
      </Tooltip>
      <MenuContent
        aria-label="User menu"
        side="right"
        align="end"
        sideOffset={12}
        className="w-54 gap-1 p-2"
      >
        {pages.map((item) => (
          <MenuLink
            key={item.href}
            currentPath={currentPath}
            item={item}
            onClick={close}
          />
        ))}
        <Separator className="bg-white/10" />
        <ThemeSwitcher />
        {user && (
          <>
            <Separator className="bg-white/10" />
            <button
              type="button"
              className={menuRow()}
              onClick={() => {
                close();

                void logout();
              }}
            >
              <LogOut />
              Logout
            </button>
          </>
        )}
      </MenuContent>
    </Popover>
  );
}
