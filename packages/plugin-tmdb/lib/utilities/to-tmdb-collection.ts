import { formatImageUrl } from "./format-image-url.ts";

import type { TmdbCollection } from "../schema/types/tmdb-collection.type.ts";

interface CollectionItem {
  id: number;
  name: string;
  poster_path?: string | null | undefined;
  backdrop_path?: string | null | undefined;
}

/**
 * Maps a collection from TMDB, either a movie's `belongs_to_collection` or
 * the collection itself, to {@link TmdbCollection}.
 */
export function toTmdbCollection(collection: CollectionItem): TmdbCollection {
  return {
    id: collection.id.toString(),
    name: collection.name,
    posterUrl: formatImageUrl(collection.poster_path, "poster"),
    backdropUrl: formatImageUrl(collection.backdrop_path, "backdrop"),
  };
}
