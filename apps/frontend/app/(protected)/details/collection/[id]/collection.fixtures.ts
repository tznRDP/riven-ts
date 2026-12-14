import { journeyFixtures } from "@repo/util-e2e";

import type { GetMediaItemStatesQuery } from "#components/providers/media-item-states/_queries/get-media-item-states.query.typegen.ts";
import type { GetCollectionQuery } from "./_queries/get-collection.query.typegen.ts";

const { unrequestedMovie: movieFixture } = journeyFixtures.mediaDetails;

/** The collection the details page's movie is part of: it and its sequel */
export const itCollection: GetCollectionQuery["tmdbCollection"] = {
  __typename: "TmdbCollection",
  id: "477208",
  name: "It Collection",
  overview:
    "A horror film series based on the 1986 novel by Stephen King, following the Losers Club as children and as adults.",
  posterUrl: "https://image.tmdb.org/t/p/w300/9E2y5Q7WlCVNEhP5GiVTjhEhx1o.jpg",
  backdropUrl:
    "https://image.tmdb.org/t/p/original/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg",
  movies: [
    {
      __typename: "TmdbIndexerData",
      id: movieFixture.tmdbId.toString(),
      title: movieFixture.title,
      posterUrl:
        "https://image.tmdb.org/t/p/w300/9E2y5Q7WlCVNEhP5GiVTjhEhx1o.jpg",
      type: "movie",
      year: movieFixture.year,
      isRequestable: true,
    },
    {
      __typename: "TmdbIndexerData",
      id: movieFixture.similar.tmdbId.toString(),
      title: movieFixture.similar.title,
      posterUrl:
        "https://image.tmdb.org/t/p/w300/zfE0R94v1E8cuKAerbskfD3VfUt.jpg",
      type: "movie",
      year: 2019,
      isRequestable: true,
    },
  ],
};

/** The collection's first movie, completed in the library */
export const itInLibrary: GetMediaItemStatesQuery["mediaItemsByExternalIds"] = [
  {
    __typename: "Movie",
    id: "riven-movie",
    type: "movie",
    state: "completed",
    isRequested: true,
    primaryExternalId: movieFixture.tmdbId.toString(),
  },
];
