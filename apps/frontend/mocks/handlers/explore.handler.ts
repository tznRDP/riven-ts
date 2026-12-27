import { HttpResponse } from "msw/http";

import { GET_DISCOVER_TOTAL } from "#app/(protected)/explore/_queries/get-discover-total.query.ts";
import { GET_PEOPLE_AMONG_RESULTS } from "#app/(protected)/explore/_queries/get-people-among-results.query.ts";
import { GET_PICKS } from "#app/(protected)/explore/_queries/get-picks.query.ts";
import { GET_POPULAR_PEOPLE } from "#app/(protected)/explore/_queries/get-popular-people.query.ts";
import { GET_SEARCH_PEOPLE } from "#app/(protected)/explore/_queries/get-search-people.query.ts";
import { GET_SEARCH_RESULTS } from "#app/(protected)/explore/_queries/get-search-results.query.ts";
import { GET_SEARCH_STUDIOS } from "#app/(protected)/explore/_queries/get-search-studios.query.ts";
import { GET_SEARCH_TOTAL } from "#app/(protected)/explore/_queries/get-search-total.query.ts";
import { GET_STUDIO } from "#app/(protected)/explore/_queries/get-studio.query.ts";
import { GET_STUDIOS } from "#app/(protected)/explore/_queries/get-studios.query.ts";
import { api } from "#mocks/graphql.ts";

import type { GetPicksQuery } from "#app/(protected)/explore/_queries/get-picks.query.typegen.ts";
import type { GetPopularPeopleQuery } from "#app/(protected)/explore/_queries/get-popular-people.query.typegen.ts";
import type { GetSearchResultsQuery } from "#app/(protected)/explore/_queries/get-search-results.query.typegen.ts";
import type { GetStudiosQuery } from "#app/(protected)/explore/_queries/get-studios.query.typegen.ts";
import type {
  TmdbDiscoverFilters,
  TopLevelMediaItemType,
} from "#app/_types/__generated__/graphql.ts";

type Pick = GetPicksQuery["tmdbDiscover"][number];

type SearchResult = GetSearchResultsQuery["search"]["results"][number];

/** A picture made up for a title, always in the same colour */
const placeholder = (title: string, size: `${number}/${number}`) =>
  `https://picsum.photos/seed/${encodeURIComponent(title)}/${size}`;

const createPick = (
  type: TopLevelMediaItemType,
  kind: string,
  number: number,
): Pick => {
  const title = `${kind} ${type === "movie" ? "Movie" : "Show"} ${number.toString()}`;

  return {
    __typename: "TmdbIndexerData",
    id: title.toLowerCase().replaceAll(" ", "-"),
    type,
    title,
    posterUrl: placeholder(title, "200/300"),
    backdropUrl: placeholder(title, "800/450"),
    year: 1990 + number,
    overview: `What ${title} is about.`,
    genres: [{ __typename: "Genre", name: "Drama" }],
    // TMDB doesn't know the TVDB ID of every show
    isRequestable: type === "movie" || number !== 2,
  };
};

/**
 * What the picks are named after: what makes the themes on the stories' date
 * different from each other. A surprise is asked for without any of it.
 */
const kindOf = ({ genreIds, language, yearFrom }: TmdbDiscoverFilters) => {
  if (genreIds) {
    return "Western";
  }

  if (language) {
    return "Korean";
  }

  return yearFrom ? "Nineties" : "Surprising";
};

/** Four movies or shows for each theme. The best of the 90s starts with one of the westerns. */
export const createPicksHandler = () =>
  api.query(GET_PICKS, ({ variables: { type, filters } }) => {
    const kind = kindOf(filters);
    const picks = [1, 2, 3, 4].map((number) => createPick(type, kind, number));

    return HttpResponse.json({
      data: {
        tmdbDiscover:
          kind === "Nineties"
            ? [createPick(type, "Western", 1), ...picks]
            : picks,
      },
    });
  });

export const createDiscoverTotalHandler = () =>
  api.query(GET_DISCOVER_TOTAL, ({ variables: { type } }) =>
    HttpResponse.json({
      data: { tmdbDiscoverTotal: type === "movie" ? 1200 : 34 },
    }),
  );

export const people = [
  {
    __typename: "TmdbPersonSummary",
    id: "130640",
    name: "Hailee Steinfeld",
    profileUrl: placeholder("Hailee Steinfeld", "200/300"),
    profession: "Actress",
  },
  {
    __typename: "TmdbPersonSummary",
    id: "525",
    name: "Christopher Nolan",
    // Not everyone has a photo
    profileUrl: null,
    profession: "Director",
  },
] as const satisfies GetPopularPeopleQuery["tmdbPopularPeople"];

export const studios = [
  {
    __typename: "TmdbStudio",
    id: "41077",
    name: "A24",
    logoUrl: "https://image.tmdb.org/t/p/w500/nxUlI9IPiieWnzHviapG0akZkz8.png",
  },
  // Nor does every studio have a logo
  { __typename: "TmdbStudio", id: "3172", name: "Blumhouse", logoUrl: null },
] as const satisfies GetStudiosQuery["tmdbWellKnownStudios"];

/** One page of results, then none */
const onFirstPage = <T>(results: readonly T[], page: number) =>
  page === 1 ? [...results] : [];

export const createPopularPeopleHandler = () =>
  api.query(GET_POPULAR_PEOPLE, ({ variables: { page } }) =>
    HttpResponse.json({
      data: { tmdbPopularPeople: onFirstPage(people, page) },
    }),
  );

export const studioHandlers = [
  api.query(GET_STUDIOS, () =>
    HttpResponse.json({ data: { tmdbWellKnownStudios: [...studios] } }),
  ),
  api.query(GET_STUDIO, ({ variables: { id } }) => {
    const studio = studios.find((candidate) => candidate.id === id);

    return studio
      ? HttpResponse.json({ data: { tmdbStudio: studio } })
      : HttpResponse.json({ errors: [{ message: `No studio ${id}` }] });
  }),
] as const;

export const searchPageSize = 20;

/** Movies and shows taking turns, by their place among all of a search's results */
const createSearchResult = (
  position: number,
  type: TopLevelMediaItemType,
): SearchResult => {
  const title = `Matrix Result ${position.toString()}`;

  return {
    __typename: "SearchResult",
    plugin: "@repo/plugin-tmdb",
    item: {
      __typename: "TmdbIndexerData",
      id: position.toString(),
      title,
      posterUrl: placeholder(title, "200/300"),
      type,
      year: 1998 + position,
      isRequestable: true,
    },
  };
};

const searchResultsOnPage = (
  page: number,
  type: TopLevelMediaItemType | null | undefined,
) =>
  Array.from({ length: searchPageSize }, (_, index) =>
    createSearchResult(
      (page - 1) * searchPageSize + index + 1,
      type ?? (index % 2 === 0 ? "movie" : "show"),
    ),
  );

/** What Riven's own search answers, two full pages of results unless told otherwise */
export const createSearchHandler = (
  search: Partial<Omit<GetSearchResultsQuery["search"], "__typename">> = {},
) =>
  api.query(GET_SEARCH_RESULTS, ({ variables: { page, type } }) =>
    HttpResponse.json({
      data: {
        search: {
          __typename: "SearchResponse" as const,
          errors: [],
          results: page <= 2 ? searchResultsOnPage(page, type) : [],
          ...search,
        },
      },
    }),
  );

interface TmdbSearchResults {
  people?: typeof people | [];
  studios?: typeof studios | [];
  total?: number;
}

/**
 * What TMDB adds to Riven's own search: people, the first of them right after
 * the first result, studios, and how many results there are.
 */
export const createTmdbSearchHandlers = ({
  people: foundPeople = people,
  studios: foundStudios = studios,
  total = 1040,
}: TmdbSearchResults = {}) =>
  [
    api.query(GET_SEARCH_PEOPLE, ({ variables: { page } }) =>
      HttpResponse.json({
        data: {
          tmdbSearch: {
            __typename: "TmdbSearch",
            people: onFirstPage(foundPeople, page),
          },
        },
      }),
    ),
    api.query(GET_PEOPLE_AMONG_RESULTS, ({ variables: { page } }) =>
      HttpResponse.json({
        data: {
          tmdbSearch: {
            __typename: "TmdbSearch",
            peopleAmongTitles: onFirstPage(foundPeople.slice(0, 1), page).map(
              (person) => ({
                __typename: "TmdbRankedPerson",
                position: 1,
                person,
              }),
            ),
          },
        },
      }),
    ),
    api.query(GET_SEARCH_STUDIOS, ({ variables: { page } }) =>
      HttpResponse.json({
        data: {
          tmdbSearch: {
            __typename: "TmdbSearch",
            studios: onFirstPage(foundStudios, page),
          },
        },
      }),
    ),
    api.query(GET_SEARCH_TOTAL, () =>
      HttpResponse.json({
        data: { tmdbSearch: { __typename: "TmdbSearch", total } },
      }),
    ),
  ] as const;
