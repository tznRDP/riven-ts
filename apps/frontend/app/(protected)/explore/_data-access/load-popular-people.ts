import { GET_POPULAR_PEOPLE } from "../_queries/get-popular-people.query.ts";
import { toPersonItem } from "../_utilities/explore-items.ts";

import type { query } from "#lib/graphql/client.ts";

/**
 * A page of the people most looked at on TMDB these days.
 *
 * @param runQuery The client to ask Riven with
 */
export async function loadPopularPeople(runQuery: typeof query, page: number) {
  const { data } = await runQuery({
    query: GET_POPULAR_PEOPLE,
    variables: { page },
  });

  if (!data) {
    throw new Error("Failed to load people from TMDB");
  }

  return data.tmdbPopularPeople.map(toPersonItem);
}
