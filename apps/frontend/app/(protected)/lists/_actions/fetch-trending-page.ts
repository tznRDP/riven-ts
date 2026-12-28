"use server";

import { createActionQuery } from "#lib/graphql/create-action-query.ts";

import { loadTrendingPage } from "../../_data-access/load-trending-page.ts";
import { toItemMap } from "../../_utilities/to-item-map.ts";

import type { TitleListSearchParams } from "../_utilities/title-lists.ts";

/** A page of the movies and shows trending on TMDB, as an item grid takes them. */
export async function fetchTrendingPage(
  { type, time }: TitleListSearchParams,
  page: number,
) {
  return toItemMap(
    await loadTrendingPage(
      createActionQuery(),
      { type, timeWindow: time },
      page,
    ),
  );
}
