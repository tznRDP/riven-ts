"use server";

import { randomInt, shuffle } from "es-toolkit";

import { createActionQuery } from "#lib/graphql/create-action-query.ts";

import { loadForEach } from "../../_data-access/load-discover-page.ts";
import { onlyFor } from "../../_utilities/title-types.ts";
import { loadListTotal } from "../_data-access/load-totals.ts";
import { GET_PICKS } from "../_queries/get-picks.query.ts";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { TitleType } from "../../_utilities/title-types.ts";

/** What a surprise can be: known well enough, and good enough to be a nice one. */
const surprises: DiscoverLists = {
  movie: { minScore: 6.3, minVotes: 500 },
  show: { minScore: 7, minVotes: 100 },
};

/** How many surprises to get at once. The window goes through their posters before it stops at one. */
const surpriseCount = 10;

const titlesPerPage = 20;

/** TMDB doesn't give any page after this one, however many there are. */
const lastPage = 500;

/** Random titles to be surprised with, that Riven has a page for. */
export async function fetchSurprises(type: TitleType) {
  const query = createActionQuery();
  const pages = await loadForEach(
    onlyFor(type, surprises),
    async (variables) => {
      const total = await loadListTotal(query, {
        [variables.type]: variables.filters,
      });
      const pageCount = Math.min(Math.ceil(total / titlesPerPage), lastPage);
      const { data } = await query({
        query: GET_PICKS,
        variables: {
          ...variables,
          page: randomInt(1, pageCount + 1),
        },
      });

      return data?.tmdbDiscover ?? [];
    },
  );

  return shuffle(
    pages.flat().filter((title) => title.isRequestable && title.posterUrl),
  ).slice(0, surpriseCount);
}
