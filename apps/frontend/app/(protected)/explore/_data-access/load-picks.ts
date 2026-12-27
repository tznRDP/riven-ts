import { cacheLife } from "next/cache";

import { query } from "#lib/graphql/service-client.ts";
import { interleave } from "#lib/utils/interleave.ts";

import { loadForEach } from "../../_data-access/load-discover-page.ts";
import { GET_PICKS } from "../_queries/get-picks.query.ts";
import { themeLists, themesInSet } from "../_utilities/themes.ts";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { TitleType } from "../../_utilities/title-types.ts";
import type { GetPicksQuery } from "../_queries/get-picks.query.typegen.ts";
import type { ThemeName } from "../_utilities/themes.ts";

export type PickedTitle = GetPicksQuery["tmdbDiscover"][number];

export interface RowOfPicks {
  theme: ThemeName;
  titles: PickedTitle[];
}

/** The first titles of a theme, the same for every viewer. */
async function loadThemeTitles(lists: DiscoverLists) {
  "use cache";

  cacheLife("days");

  return interleave(
    await loadForEach(lists, async (variables) => {
      const { data } = await query({ query: GET_PICKS, variables });

      if (!data) {
        throw new Error(`Failed to load ${variables.type}s from TMDB`);
      }

      return data.tmdbDiscover;
    }),
  );
}

/**
 * The rows of a set of picks. A title in two of them stays in the first, and a
 * row that can't be loaded is left out.
 *
 * @throws When there are none to show
 */
export async function loadPicks(type: TitleType, set: number, year: number) {
  const themes = themesInSet(type, set);
  const loadedRows = await Promise.allSettled(
    themes.map(async (theme) => ({
      theme,
      titles: await loadThemeTitles(themeLists(theme, type, year)),
    })),
  );
  const shownTitles = new Set<string>();
  const rows: RowOfPicks[] = [];

  for (const row of loadedRows) {
    if (row.status === "rejected") {
      continue;
    }

    const titles = row.value.titles.filter(
      (title) => !shownTitles.has(`${title.type}:${title.id}`),
    );

    for (const title of titles) {
      shownTitles.add(`${title.type}:${title.id}`);
    }

    if (titles.length > 0) {
      rows.push({ theme: row.value.theme, titles });
    }
  }

  if (rows.length === 0) {
    throw new Error("Failed to load any picks from TMDB");
  }

  return rows;
}
