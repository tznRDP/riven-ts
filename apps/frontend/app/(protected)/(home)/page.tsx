import { cn } from "cn";

import { fly } from "#components/_animations/fly.ts";

import { RecentlyAdded } from "./_components/recently-added/recently-added.tsx";
import {
  TMDBPopular,
  TMDBUpcoming,
} from "./_components/tmdb-discover/tmdb-discover.tsx";
import { TMDBGenres } from "./_components/tmdb-genres/tmdb-genres.tsx";
import { TMDBNowPlaying } from "./_components/tmdb-now-playing/tmdb-now-playing.tsx";
import { TMDBTrendingMovies } from "./_components/tmdb-trending-movies/tmdb-trending-movies.tsx";
import { TMDBTrendingShows } from "./_components/tmdb-trending-shows/tmdb-trending-shows.tsx";

/**
 * Home route with the now-playing hero, recently added items, and trending,
 * popular and upcoming movies and shows to browse, also by genre.
 */
export default function HomePage() {
  return (
    <div
      className="
        relative z-10 flex w-full flex-col gap-10 pb-24
        md:gap-12
      "
    >
      <div
        className={cn(
          `
            w-full px-4 fill-mode-backwards
            md:px-8
          `,
          fly,
        )}
      >
        <TMDBNowPlaying heightClass="h-[50vh] min-h-[500px] max-h-[800px]" />
      </div>
      <div
        className="
          mx-auto flex w-full max-w-600 flex-col gap-12 px-6
          md:px-12
          lg:px-16
        "
      >
        <RecentlyAdded />
        <div
          className={cn(
            "flex flex-col gap-4 delay-150 fill-mode-backwards",
            fly,
          )}
        >
          <TMDBTrendingMovies />
        </div>
        <div
          className={cn(
            "flex flex-col gap-4 delay-200 fill-mode-backwards",
            fly,
          )}
        >
          <TMDBTrendingShows />
        </div>
        <div
          className={cn(
            "flex flex-col gap-4 delay-250 fill-mode-backwards",
            fly,
          )}
        >
          <TMDBPopular />
        </div>
        <div
          className={cn(
            "flex flex-col gap-4 delay-300 fill-mode-backwards",
            fly,
          )}
        >
          <TMDBUpcoming />
        </div>
        <div
          className={cn(
            "flex flex-col gap-4 delay-350 fill-mode-backwards",
            fly,
          )}
        >
          <TMDBGenres />
        </div>
      </div>
    </div>
  );
}
