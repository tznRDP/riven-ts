import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { interleave } from "#lib/utils/interleave.ts";

import { GET_TMDB_DISCOVER } from "../_queries/get-tmdb-discover.query.ts";

import type { TmdbDiscoverFilters } from "#app/_types/__generated__/graphql.ts";
import type { query } from "#lib/graphql/client.ts";

/** What narrows down the movies in a list, and the shows. A list has only those that are in here. */
export type DiscoverLists = Partial<
  Record<TopLevelMediaItemType, TmdbDiscoverFilters>
>;

/**
 * Loads something for the movies in a list, and for the shows.
 *
 * @returns What's loaded for each, movies first. Empty for a list with neither
 */
export const loadForEach = async <T>(
  lists: DiscoverLists,
  load: (variables: {
    type: TopLevelMediaItemType;
    filters: TmdbDiscoverFilters;
  }) => Promise<T>,
) =>
  Promise.all(
    TopLevelMediaItemType.options.flatMap((type) => {
      const filters = lists[type];

      return filters ? [load({ type, filters })] : [];
    }),
  );

/**
 * A page of the movies and shows TMDB has for the filters, taking turns when
 * a list has both.
 *
 * @param runQuery The client to ask Riven with: the viewer's own, or the shared one inside `"use cache"`
 */
export async function loadDiscoverPage(
  runQuery: typeof query,
  lists: DiscoverLists,
  page = 1,
) {
  return interleave(
    await loadForEach(lists, async (variables) => {
      const { data } = await runQuery({
        query: GET_TMDB_DISCOVER,
        variables: { ...variables, page },
      });

      if (!data) {
        throw new Error(`Failed to load ${variables.type}s from TMDB`);
      }

      return data.tmdbDiscover;
    }),
  );
}
