import { query } from "#lib/graphql/client.ts";

import { GET_PEOPLE_AMONG_RESULTS } from "../_queries/get-people-among-results.query.ts";
import { GET_SEARCH_PEOPLE } from "../_queries/get-search-people.query.ts";
import { GET_SEARCH_RESULTS } from "../_queries/get-search-results.query.ts";
import { GET_SEARCH_STUDIOS } from "../_queries/get-search-studios.query.ts";
import { toPersonItem, toStudioItem } from "../_utilities/explore-items.ts";
import { isTitleTab } from "../_utilities/explore-view.ts";
import { mixSearchResults } from "../_utilities/mix-search-results.ts";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { GetSearchResultsQuery } from "../_queries/get-search-results.query.typegen.ts";
import type { ExploreItem } from "../_utilities/explore-items.ts";
import type { ExploreTab } from "../_utilities/explore-view.ts";

export interface SearchPage {
  items: ExploreItem[];
  /** The plugins that couldn't be searched. */
  errors: GetSearchResultsQuery["search"]["errors"];
}

/** Studios among other results are only those people may know, which have a logo, and not too many. */
const maxStudiosAmongResults = 3;

async function searchTitles(
  searchQuery: string,
  type: TopLevelMediaItemType | null,
  page: number,
): Promise<SearchPage> {
  const { data } = await query({
    query: GET_SEARCH_RESULTS,
    variables: { query: searchQuery, type, page },
  });

  if (!data) {
    throw new Error("Failed to load search results");
  }

  return {
    items: data.search.results.map(({ item }) => item),
    errors: data.search.errors,
  };
}

async function searchPeople(searchQuery: string, page: number) {
  const { data } = await query({
    query: GET_SEARCH_PEOPLE,
    variables: { query: searchQuery, page },
  });

  return data?.tmdbSearch.people.map(toPersonItem) ?? [];
}

async function searchPeopleAmongTitles(searchQuery: string, page: number) {
  const { data } = await query({
    query: GET_PEOPLE_AMONG_RESULTS,
    variables: { query: searchQuery, page },
  });

  return (
    data?.tmdbSearch.peopleAmongTitles.map(({ position, person }) => ({
      position,
      item: toPersonItem(person),
    })) ?? []
  );
}

async function searchStudios(searchQuery: string, page: number) {
  const { data } = await query({
    query: GET_SEARCH_STUDIOS,
    variables: { query: searchQuery, page },
  });

  return data?.tmdbSearch.studios.map(toStudioItem) ?? [];
}

/** The studios among the results on the All tab. There are none when TMDB can't say. */
export async function searchStudiosAmongResults(searchQuery: string) {
  const studios = await searchStudios(searchQuery, 1).catch(() => []);

  return studios
    .filter(({ posterUrl }) => posterUrl)
    .slice(0, maxStudiosAmongResults);
}

/**
 * Everything on the All tab. Movies and shows are what it's about, so they show
 * without the people and studios when those can't be loaded.
 */
async function searchEverything(
  searchQuery: string,
  page: number,
): Promise<SearchPage> {
  const [{ items: titles, errors }, people, studios] = await Promise.all([
    searchTitles(searchQuery, null, page),
    searchPeopleAmongTitles(searchQuery, page).catch(() => []),
    page === 1 ? searchStudiosAmongResults(searchQuery) : [],
  ]);

  return {
    items: mixSearchResults({ query: searchQuery, titles, people, studios }),
    errors,
  };
}

/** A page of what a search finds on a tab, the best matches first. */
export async function loadSearchPage(
  searchQuery: string,
  type: ExploreTab,
  page: number,
): Promise<SearchPage> {
  if (type === "all") {
    return searchEverything(searchQuery, page);
  }

  if (isTitleTab(type)) {
    return searchTitles(searchQuery, type, page);
  }

  return {
    items: await (type === "person" ? searchPeople : searchStudios)(
      searchQuery,
      page,
    ),
    errors: [],
  };
}
