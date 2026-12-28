import { Search } from "lucide-react";
import { DateTime } from "luxon";
import { io } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { Button } from "#components/_ui/button.tsx";
import { ItemGrid } from "#components/item-grid/item-grid.tsx";
import { query as runQuery } from "#lib/graphql/client.ts";

import { InfiniteItemGrid } from "../../_components/infinite-item-grid/infinite-item-grid.tsx";
import { toItemMap } from "../../_utilities/to-item-map.ts";
import { LibraryMessage } from "../../library/_components/library-message.tsx";
import { fetchDiscoverPage } from "../../lists/_actions/fetch-discover-page.ts";
import { fetchPopularPeople } from "../_actions/fetch-popular-people.ts";
import { fetchSearchPage } from "../_actions/fetch-search-page.ts";
import { loadSearchPage } from "../_data-access/load-search-page.ts";
import { loadStudios } from "../_data-access/load-studios.ts";
import { toExploreAddress, toExploreView } from "../_utilities/explore-view.ts";
import { studioLists } from "../_utilities/studio-lists.ts";
import { themeLists } from "../_utilities/themes.ts";
import { ExploreLink } from "./explore-link.tsx";
import { LoadError } from "./load-error.tsx";
import { Picks } from "./picks.tsx";
import { StudioCard } from "./studio-card.tsx";
import { StudioGrid } from "./studio-grid.tsx";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { TitleType } from "../../_utilities/title-types.ts";
import type { ExploreTab, ExploreView } from "../_utilities/explore-view.ts";
import type { Route } from "next";

interface NothingFoundProps {
  description: string;
  /** The way to something there is */
  link: { label: string; href: Route };
}

function NothingFound({ description, link }: NothingFoundProps) {
  return (
    <div
      className="
        flex min-h-[50vh] flex-col items-center justify-center space-y-4
        text-center
      "
    >
      <LibraryMessage
        icon={Search}
        title="Nothing found"
        description={description}
        button={
          <Button
            asChild
            variant="outline"
            className="
              border-white/10
              hover:bg-white/5
            "
          >
            <ExploreLink href={link.href}>{link.label}</ExploreLink>
          </Button>
        }
      />
    </div>
  );
}

/** What didn't match a search, on each tab */
const nothingMatches = {
  all: "Nothing matches",
  movie: "No movies match",
  show: "No shows match",
  person: "No people match",
  studio: "No studios match",
} as const satisfies Record<ExploreTab, string>;

async function SearchResults({
  query,
  type,
}: {
  query: string;
  type: ExploreTab;
}) {
  const { items, errors } = await loadSearchPage(runQuery, query, type, 1);

  return (
    <>
      {errors.length > 0 && (
        <p className="mb-6 text-sm text-muted-foreground">
          Some sources could not be searched:{" "}
          {errors
            .map(({ plugin, message }) => `${plugin} (${message})`)
            .join(", ")}
        </p>
      )}
      {items.length > 0 ? (
        <ItemGrid>
          <InfiniteItemGrid
            key={`${type}:${query}`}
            initialData={toItemMap(items)}
            fetchPage={fetchSearchPage.bind(null, query, type)}
            noItemsFoundMessage="Nothing found"
          />
        </ItemGrid>
      ) : (
        <NothingFound
          description={`${nothingMatches[type]} "${query}".`}
          link={{ label: "Clear search", href: toExploreAddress({ type }) }}
        />
      )}
    </>
  );
}

async function PopularPeople() {
  return (
    <ItemGrid>
      <InfiniteItemGrid
        initialData={await fetchPopularPeople(1)}
        fetchPage={fetchPopularPeople}
        noItemsFoundMessage="Nobody found"
      />
    </ItemGrid>
  );
}

async function Studios() {
  const studios = await loadStudios();

  return (
    <StudioGrid>
      {studios.map((studio) => (
        <StudioCard key={studio.id} {...studio} />
      ))}
    </StudioGrid>
  );
}

/** What there's none of in a list, on each tab */
const noTitles = {
  all: "TMDB doesn't have any titles here.",
  movie: "There are only shows here.",
  show: "There are only movies here.",
} as const satisfies Record<TitleType, string>;

interface TitlesProps {
  lists: DiscoverLists;
  type: TitleType;
  /** Where the titles of both types are */
  allHref: Route;
}

async function Titles({ lists, type, allHref }: TitlesProps) {
  const firstPage = await fetchDiscoverPage(lists, 1);

  if (firstPage.size === 0) {
    return (
      <NothingFound
        description={noTitles[type]}
        link={
          type === "all"
            ? { label: "Back to Explore", href: toExploreAddress({}) }
            : { label: "Show all", href: allHref }
        }
      />
    );
  }

  return (
    <ItemGrid>
      <InfiniteItemGrid
        key={JSON.stringify(lists)}
        initialData={firstPage}
        fetchPage={fetchDiscoverPage.bind(null, lists)}
        noItemsFoundMessage="Nothing found"
      />
    </ItemGrid>
  );
}

/** What's on the page. Called rather than rendered, for its caller to catch what goes wrong in it. */
async function renderView(view: ExploreView) {
  switch (view.kind) {
    case "search": {
      return SearchResults(view);
    }
    case "people": {
      return PopularPeople();
    }
    case "studios": {
      return Studios();
    }
    case "studio": {
      return Titles({
        lists: studioLists(view.id, view.type),
        type: view.type,
        allHref: toExploreAddress({ studio: view.id }),
      });
    }
    case "theme": {
      return Titles({
        lists: themeLists(view.name, view.type, DateTime.now().year),
        type: view.type,
        allHref: toExploreAddress({ pick: view.name }),
      });
    }
    case "picks": {
      return Picks(view);
    }
  }
}

interface ExploreContentProps {
  searchParams: PageProps<"/explore">["searchParams"];
}

/**
 * Everything under Explore's title and tabs.
 *
 * It says so itself when something can't be loaded, rather than leaving that to
 * an error boundary, as those would stay up on the other tabs too: they only
 * clear when the path changes.
 */
export async function ExploreContent({ searchParams }: ExploreContentProps) {
  const view = toExploreView(await searchParams);

  await io();

  try {
    return await renderView(view);
  } catch (error) {
    unstable_rethrow(error);

    return <LoadError message="Unable to load this from TMDB right now." />;
  }
}
