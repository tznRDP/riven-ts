"use server";

import { toItemMap } from "../../_utilities/to-item-map.ts";
import { loadPopularPeople } from "../_data-access/load-popular-people.ts";

/** A page of the people most looked at on TMDB, as an item grid takes them. */
export async function fetchPopularPeople(page: number) {
  return toItemMap(await loadPopularPeople(page));
}
