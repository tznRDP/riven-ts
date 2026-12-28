import { query } from "#lib/graphql/client.ts";

import { loadForEach } from "../../_data-access/load-discover-page.ts";
import { GET_DISCOVER_TOTAL } from "../_queries/get-discover-total.query.ts";
import { GET_SEARCH_TOTAL } from "../_queries/get-search-total.query.ts";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { ExploreTab } from "../_utilities/explore-view.ts";

/**
 * How many movies and shows TMDB has in a list.
 *
 * @param runQuery The client to ask Riven with
 */
export async function loadListTotal(
  runQuery: typeof query,
  lists: DiscoverLists,
) {
  const totals = await loadForEach(lists, async (variables) => {
    const { data } = await runQuery({ query: GET_DISCOVER_TOTAL, variables });

    return data?.tmdbDiscoverTotal ?? 0;
  });

  return totals.reduce((sum, total) => sum + total, 0);
}

/** How many results TMDB has for a search. On the All tab, that's without the studios. */
export async function loadSearchTotal(searchQuery: string, type: ExploreTab) {
  const { data } = await query({
    query: GET_SEARCH_TOTAL,
    variables: { query: searchQuery, type },
  });

  return data?.tmdbSearch.total ?? 0;
}
