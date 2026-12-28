import { ChevronLeft, RefreshCw } from "lucide-react";
import { DateTime } from "luxon";
import { io } from "next/cache";

import { query } from "#lib/graphql/client.ts";

import { searchStudiosAmongResults } from "../_data-access/load-search-page.ts";
import { loadStudio } from "../_data-access/load-studios.ts";
import { loadListTotal, loadSearchTotal } from "../_data-access/load-totals.ts";
import { toExploreAddress, toExploreView } from "../_utilities/explore-view.ts";
import { studioLists } from "../_utilities/studio-lists.ts";
import { themeLists, themeTitle } from "../_utilities/themes.ts";
import { ExploreLink } from "./explore-link.tsx";

import type { ExploreView } from "../_utilities/explore-view.ts";
import type { LucideIcon } from "lucide-react";
import type { Route } from "next";

interface Line {
  /** What's on the page */
  label: string;
  /** How much of it there is, or a word about it. Left out when it can't be loaded. */
  detail?: string | null;
  link?: {
    label: string;
    /** The end of the label, which there's no room for on a phone */
    rest?: string;
    icon: LucideIcon;
    href: Route;
    /** Takes the page's place in the browser's history, for more of the same */
    isReplacing?: boolean;
  };
}

/** A count that can't be loaded is no reason to go without the rest of the page. */
const countOf = async (total: Promise<number>, noun: string) =>
  total
    .then(
      (count) =>
        `${count.toLocaleString("en")} ${noun}${count === 1 ? "" : "s"}`,
    )
    .catch(() => null);

async function toLine(view: ExploreView): Promise<Line> {
  switch (view.kind) {
    case "search": {
      const total = Promise.all([
        loadSearchTotal(view.query, view.type),
        view.type === "all" ? searchStudiosAmongResults(query, view.query) : [],
      ]).then(([count, studios]) => count + studios.length);

      return { label: "Search", detail: await countOf(total, "result") };
    }
    case "people": {
      return { label: "People", detail: "Popular now" };
    }
    case "studios": {
      return { label: "Studios", detail: "Pick one" };
    }
    case "studio": {
      const [studio, detail] = await Promise.all([
        loadStudio(view.id).catch(() => null),
        countOf(loadListTotal(query, studioLists(view.id, view.type)), "title"),
      ]);

      return {
        label: studio?.name ?? "Studio",
        detail,
        link: {
          label: "Back",
          rest: "to the studios",
          icon: ChevronLeft,
          href: toExploreAddress({ type: "studio" }),
        },
      };
    }
    case "theme": {
      const lists = themeLists(view.name, view.type, DateTime.now().year);

      return {
        label: themeTitle(view.name),
        detail: await countOf(loadListTotal(query, lists), "title"),
        link: {
          label: "Back",
          rest: "to the picks",
          icon: ChevronLeft,
          href: toExploreAddress({ type: view.type }),
        },
      };
    }
    case "picks": {
      return {
        label: "Picks",
        detail: "New every day",
        link: {
          label: "Other picks",
          icon: RefreshCw,
          href: toExploreAddress({ type: view.type, set: view.set + 1 }),
          isReplacing: true,
        },
      };
    }
  }
}

interface ExploreLineProps {
  searchParams: PageProps<"/explore">["searchParams"];
}

/** The line under Explore's title: what's on the page, how much of it, and a way on or back. */
export async function ExploreLine({ searchParams }: ExploreLineProps) {
  const view = toExploreView(await searchParams);

  await io();

  const { label, detail, link } = await toLine(view);

  return (
    <>
      <span className="min-w-0 truncate font-mono text-xs tracking-widest uppercase">
        {label}
      </span>
      <span
        className="
          hidden h-px w-8 shrink-0 bg-zinc-800
          sm:block
        "
      />
      <span
        aria-live="polite"
        className="shrink-0 font-mono text-sm text-primary"
      >
        {detail}
      </span>
      {link && (
        <ExploreLink
          href={link.href}
          replace={link.isReplacing ?? false}
          scroll={!link.isReplacing}
          aria-label={link.rest && `${link.label} ${link.rest}`}
          className="
            flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs
            text-zinc-300 transition-colors outline-none
            hover:bg-white/10 hover:text-foreground
            focus-visible:ring-2 focus-visible:ring-ring/50
          "
        >
          <link.icon className="size-3" aria-hidden />
          <span>
            {link.label}
            {link.rest && (
              <span
                className="
                  hidden
                  sm:inline
                "
              >
                {` ${link.rest}`}
              </span>
            )}
          </span>
        </ExploreLink>
      )}
    </>
  );
}
