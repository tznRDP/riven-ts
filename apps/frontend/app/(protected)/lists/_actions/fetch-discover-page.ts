"use server";

import { query } from "#lib/graphql/client.ts";

import { loadDiscoverPage } from "../../_data-access/load-discover-page.ts";
import { toItemMap } from "../../_utilities/to-item-map.ts";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";

/** A page of the movies and shows TMDB has for the filters, as an item grid takes them. */
export async function fetchDiscoverPage(lists: DiscoverLists, page: number) {
  return toItemMap(await loadDiscoverPage(query, lists, page));
}
