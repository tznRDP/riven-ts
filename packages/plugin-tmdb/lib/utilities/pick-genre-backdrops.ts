import { formatImageUrl } from "./format-image-url.ts";

import type { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import type { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

/**
 * Picks a picture for each genre: the backdrop of its most popular movie or
 * show. The biggest titles are in several genres, so a genre goes without those
 * already picked for one before it.
 *
 * @returns The URLs by genre ID. A genre whose titles can't be looked up has none
 */
export async function pickGenreBackdrops(
  api: TmdbAPI,
  type: TopLevelMediaItemType,
  genreIds: string[],
): Promise<ReadonlyMap<string, string>> {
  const lists = await Promise.allSettled(
    genreIds.map(async (genreId) => {
      const { results } =
        type === "movie"
          ? await api.discoverMovies({ genreIds: [genreId] }, 1)
          : await api.discoverShows({ genreIds: [genreId] }, 1);

      return (results ?? []).map((item) => item.backdrop_path);
    }),
  );
  const urls = new Map<string, string>();

  for (const [index, genreId] of genreIds.entries()) {
    const list = lists[index];
    const pickedUrls = new Set(urls.values());
    const url =
      list?.status === "fulfilled"
        ? list.value
            .map((path) => formatImageUrl(path, "backdrop", "w780"))
            .find((candidate) => candidate && !pickedUrls.has(candidate))
        : null;

    if (url) {
      urls.set(genreId, url);
    }
  }

  return urls;
}
