import { query } from "#lib/graphql/client.ts";

import { GET_POPULAR_PEOPLE } from "../_queries/get-popular-people.query.ts";
import { toPersonItem } from "../_utilities/explore-items.ts";

/** A page of the people most looked at on TMDB these days. */
export async function loadPopularPeople(page: number) {
  const { data } = await query({
    query: GET_POPULAR_PEOPLE,
    variables: { page },
  });

  if (!data) {
    throw new Error("Failed to load people from TMDB");
  }

  return data.tmdbPopularPeople.map(toPersonItem);
}
