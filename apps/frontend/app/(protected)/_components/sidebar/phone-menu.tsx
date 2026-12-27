"use client";

import { cn } from "cn";
import { Menu } from "lucide-react";
import Link from "next/link";

import { Button } from "#components/_ui/button.tsx";
import { Popover, PopoverTrigger } from "#components/_ui/popover.tsx";
import { Separator } from "#components/_ui/separator.tsx";
import { ThemeSwitcher } from "#components/theme-switcher/theme-switcher.tsx";

import { LogOutButton } from "./_components/log-out-button.tsx";
import { MenuContent } from "./_components/menu-content.tsx";
import { MenuLink } from "./_components/menu-link.tsx";
import { UserAvatar } from "./_components/user-avatar.tsx";
import { useMenu } from "./_hooks/use-menu.ts";

import type { SidebarProps } from "./sidebar.tsx";

const profilePath = "/profile";

/**
 * What the sidebar and its menu have, for a phone, which has no room for a
 * sidebar: a button that opens all of it as one menu, from the bottom up.
 */
export function PhoneMenu({
  currentPath,
  items,
  menuItems,
  user,
}: SidebarProps) {
  const { close, isOpen, setIsOpen } = useMenu(currentPath);
  // The user's name leads to their profile already
  const pages = [...items, ...menuItems].filter(
    ({ hidden: isHidden, href }) => !isHidden && href !== profilePath,
  );

  return (
    // As a modal, a tap beside the menu only closes it, whatever is under it
    <Popover modal open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label="Menu"
          className="
            size-10 rounded-full
            md:hidden
          "
        >
          <Menu className="size-5" />
        </Button>
      </PopoverTrigger>
      <MenuContent
        aria-label="Menu"
        side="top"
        align="end"
        alignOffset={-2}
        sideOffset={12}
        collisionPadding={16}
        // From the bottom up, so the pages are nearest to the thumb, and in
        // view when the menu is taller than the screen
        className="
          flex-col-reverse gap-2 p-3
          md:hidden
        "
      >
        <nav aria-label="Main Navigation" className="flex flex-col gap-1">
          {pages.map((item) => (
            <MenuLink
              key={item.href}
              currentPath={currentPath}
              item={item}
              onClick={close}
            />
          ))}
        </nav>
        <Separator className="bg-white/10" />
        <ThemeSwitcher />
        <div className="flex items-center justify-between gap-1">
          <Link
            href={user ? profilePath : "/login"}
            onClick={close}
            aria-current={currentPath === profilePath ? "page" : undefined}
            className={cn(
              `
                flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2
                transition-colors
                hover:bg-white/10
              `,
              currentPath === profilePath && "bg-white/10",
            )}
          >
            <UserAvatar user={user} />
            <span className="min-w-0">
              <span className="block truncate font-medium">
                {user?.name ?? "Guest"}
              </span>
              <span className="block text-xs text-muted-foreground">
                {user ? "Profile" : "Login"}
              </span>
            </span>
          </Link>
          {user && <LogOutButton onLogOut={close} />}
        </div>
      </MenuContent>
    </Popover>
  );
}
