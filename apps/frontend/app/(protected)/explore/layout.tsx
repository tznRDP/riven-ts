import { Suspense } from "react";

import { PageShell } from "#components/page-shell/page-shell.tsx";

import { ExploreTabs } from "./_components/explore-tabs.tsx";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore",
};

/**
 * Explore's title and tabs, which stay exactly where they are whatever is on
 * the page. The page itself adds the line under the title and what's below the
 * tabs, each to its own row of this grid. The picture behind the picks reaches
 * up behind the title, line and tabs, so those have a higher `z-index`.
 */
export default function ExploreLayout({ children }: LayoutProps<"/explore">) {
  return (
    <PageShell
      // On a phone it reaches the edges of the screen, to not cut off the arrows beside the rows
      className="
        relative z-10 -mx-4 flex min-h-screen flex-col overflow-x-hidden
        bg-transparent px-8
        md:mx-0
      "
    >
      <div
        className="
          group/explore relative isolate z-10 mx-auto grid w-full max-w-600
          grid-cols-1 pt-12
          md:pt-0
          xl:grid-cols-[1fr_auto]
        "
      >
        <h1
          className="
            z-10 row-start-1 font-serif text-5xl font-medium tracking-tight
            text-white/90
            md:text-7xl
          "
        >
          Explore
        </h1>
        <div
          className="
            z-10 row-start-3 -mx-8 mt-6 min-h-9.5 scrollbar-none overflow-x-auto
            px-8
            md:mx-0 md:px-0
            xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mt-0 xl:self-end
          "
        >
          <Suspense>
            <ExploreTabs />
          </Suspense>
        </div>
        {children}
      </div>
    </PageShell>
  );
}
