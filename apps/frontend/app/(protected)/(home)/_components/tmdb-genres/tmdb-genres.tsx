import { cacheLife, io } from "next/cache";
import { Suspense } from "react";

import { toGenreAddress } from "#app/(protected)/lists/_utilities/list-media-types.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { query } from "#lib/graphql/service-client.ts";

import { ToggledSection } from "../toggled-section.tsx";
import { GET_TMDB_GENRES } from "./_queries/get-tmdb-genres.query.ts";
import { GenreCarousel, GenreCarouselSkeleton } from "./genre-carousel.tsx";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";

/** Movies and shows each have genres of their own, so there's no All here. */
const mediaTypeOptions = [
  { label: "Movies", value: "movie" },
  { label: "Shows", value: "show" },
] as const satisfies readonly ToggleOption<TopLevelMediaItemType>[];

interface TMDBGenresSlotProps {
  type: TopLevelMediaItemType;
}

/** RSC which caches a carousel of TMDB's genres, each with a picture. */
async function TMDBGenresContent({ type }: TMDBGenresSlotProps) {
  "use cache";

  cacheLife("days");

  const { data } = await query({
    query: GET_TMDB_GENRES,
    variables: { type },
  });

  if (!data?.tmdbGenres) {
    throw new Error(`Failed to load ${type} genres`);
  }

  return (
    <GenreCarousel
      genres={data.tmdbGenres.map(({ id, name, backdropUrl }) => ({
        name,
        backdropUrl,
        href: toGenreAddress(type, id),
      }))}
    />
  );
}

async function TMDBGenresLoader(props: TMDBGenresSlotProps) {
  await io();

  return <TMDBGenresContent {...props} />;
}

function TMDBGenresSlot(props: TMDBGenresSlotProps) {
  return (
    <ErrorFallback message={`Unable to load ${props.type} genres.`}>
      <Suspense fallback={<GenreCarouselSkeleton />}>
        <TMDBGenresLoader {...props} />
      </Suspense>
    </ErrorFallback>
  );
}

/** The genres of movies and shows, each linking to a list of what's in it. */
export function TMDBGenres() {
  return (
    <ToggledSection
      title="Genres"
      options={mediaTypeOptions}
      slots={{
        movie: <TMDBGenresSlot type="movie" />,
        show: <TMDBGenresSlot type="show" />,
      }}
    />
  );
}
