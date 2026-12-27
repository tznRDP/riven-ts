"use client";

import { cn } from "cn";
import { Menu } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "#components/_ui/button.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "#components/_ui/popover.tsx";
import { ThemeSwitcher } from "#components/theme-switcher/theme-switcher.tsx";

import { LogOutButton } from "./_components/log-out-button.tsx";
import { UserAvatar } from "./_components/user-avatar.tsx";

import type { SidebarProps } from "./sidebar.tsx";

const profilePath = "/profile";

/**
 * What the sidebar has, for a phone, which has no room for one: a button that
 * opens it as a menu.
 */
export function PhoneMenu({ currentPath, items, user }: SidebarProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    setIsOpen(false);
  };

  // The frame around the pages stays when the page changes, so it doesn't close
  // by itself when going back in the browser, or after logging out
  useLayoutEffect(() => close, [currentPath]);

  // The user's name leads to their profile already
  const pages = items.filter(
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
            size-10 rounded-xl bg-background/60 backdrop-blur-md
            md:hidden
          "
        >
          <Menu className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        aria-label="Menu"
        align="end"
        sideOffset={8}
        // The first button would get the focus and open its tooltip for it, which
        // is what Escape closes then, instead of the menu
        onOpenAutoFocus={(event) => {
          event.preventDefault();

          contentRef.current?.focus();
        }}
        className="
          max-h-(--radix-popover-content-available-height) gap-2 overflow-y-auto
          rounded-2xl border border-white/10 bg-zinc-950/95 p-3 shadow-2xl
          ring-0 shadow-black/50 backdrop-blur-2xl
          md:hidden
        "
      >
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
            <UserAvatar user={user ?? { name: "Guest", image: null }} />
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground/90">
                {user?.name ?? "Guest"}
              </span>
              <span className="block text-xs text-muted-foreground">
                {user ? "Profile" : "Login"}
              </span>
            </span>
          </Link>
          <ThemeSwitcher />
          {user && <LogOutButton onLogOut={close} />}
        </div>
        <nav aria-label="Main Navigation" className="flex flex-col gap-1">
          {pages.map(({ href, icon, label }) => {
            const isCurrentPath = currentPath === href;

            return (
              <Link
                key={href}
                href={href}
                onClick={close}
                aria-current={isCurrentPath ? "page" : undefined}
                className={cn(
                  `
                    flex items-center gap-3 rounded-xl px-4 py-2.5 font-medium
                    transition-colors
                    hover:bg-white/10 hover:text-foreground
                    [&_svg]:size-4
                  `,
                  isCurrentPath
                    ? "bg-white/10 text-primary"
                    : "text-muted-foreground",
                )}
              >
                {icon}
                {label}
              </Link>
            );
          })}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
