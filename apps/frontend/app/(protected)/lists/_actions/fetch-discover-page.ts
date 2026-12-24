"use server";

import { GET_TMDB_DISCOVER } from "#app/(protected)/_queries/get-tmdb-discover.query.ts";
import { getClient } from "#lib/graphql/client.ts";

import type { GetTmdbDiscoverQueryVariables } from "#app/(protected)/_queries/get-tmdb-discover.query.typegen.ts";

/** A page of the movies or shows TMDB has for the filters, by their IDs. */
export async function fetchDiscoverPage(
  filters: Omit<GetTmdbDiscoverQueryVariables, "page">,
  page: number,
) {
  const { data } = await getClient().query({
    query: GET_TMDB_DISCOVER,
    variables: { ...filters, page },
  });

  return new Map((data?.tmdbDiscover ?? []).map((item) => [item.id, item]));
}
