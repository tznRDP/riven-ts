"use client";

import { usePathname } from "next/navigation";
import { useRef } from "react";

import { ImmersiveBackground } from "#components/immersive-background/immersive-background.tsx";
import { PageShell } from "#components/page-shell/page-shell.tsx";
import { PageReturnProvider } from "#components/providers/page-return/page-return-provider.tsx";

import { usePageScroll } from "./_hooks/use-page-scroll.ts";
import { Header } from "./header.tsx";
import { PhoneMenu } from "./sidebar/phone-menu.tsx";
import { Sidebar } from "./sidebar/sidebar.tsx";

import type { User } from "#lib/auth/types.ts";
import type { SidebarItem } from "./sidebar/sidebar.tsx";
import type { PropsWithChildren } from "react";

interface PageWrapperProps {
  user: User | undefined;
  userAgentHeader: string | null;
  sidebarItems: readonly SidebarItem[];
  /** The pages that go in the user's menu */
  menuItems: readonly SidebarItem[];
}

/**
 * Authenticated app layout combining the sidebar, header, immersive background
 * and main content.
 */
export function PageWrapper({
  children,
  menuItems,
  sidebarItems,
  user,
  userAgentHeader,
}: PropsWithChildren<PageWrapperProps>) {
  const pathname = usePathname();
  const shell = useRef<HTMLDivElement>(null);
  const isReturning = usePageScroll(shell);

  return (
    <div
      className="
        relative grid h-(--visible-height,100dvh) w-screen grid-cols-1
        overflow-hidden bg-background
        md:grid-cols-[auto_1fr]
      "
    >
      <Sidebar
        items={sidebarItems}
        menuItems={menuItems}
        currentPath={pathname}
        user={user}
      />
      <Header modifierKey={userAgentHeader?.includes("Mac") ? "⌘" : "⌃"}>
        <PhoneMenu
          items={sidebarItems}
          menuItems={menuItems}
          currentPath={pathname}
          user={user}
        />
      </Header>
      <PageShell ref={shell} className="z-1">
        <ImmersiveBackground />
        <main>
          <PageReturnProvider isReturning={isReturning}>
            {children}
          </PageReturnProvider>
        </main>
      </PageShell>
      {/* <MobileNav /> */}
    </div>
  );
}
