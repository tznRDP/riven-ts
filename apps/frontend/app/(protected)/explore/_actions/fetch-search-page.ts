"use server";

import { createActionQuery } from "#lib/graphql/create-action-query.ts";

import { toItemMap } from "../../_utilities/to-item-map.ts";
import { loadSearchPage } from "../_data-access/load-search-page.ts";

import type { ExploreTab } from "../_utilities/explore-view.ts";

/** A further page of what a search finds on a tab, as an item grid takes it. */
export async function fetchSearchPage(
  query: string,
  type: ExploreTab,
  page: number,
) {
  const { items } = await loadSearchPage(
    createActionQuery(),
    query,
    type,
    page,
  );

  return toItemMap(items);
}
