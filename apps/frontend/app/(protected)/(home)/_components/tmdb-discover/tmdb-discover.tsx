import { cacheLife, io } from "next/cache";
import { Suspense } from "react";

import { GET_TMDB_DISCOVER } from "#app/(protected)/_queries/get-tmdb-discover.query.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { query } from "#lib/graphql/service-client.ts";

import { mediaTypeOptions } from "../media-type-options.ts";
import { ToggledSection } from "../toggled-section.tsx";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";

interface TMDBDiscoverSlotProps {
  type: TopLevelMediaItemType;
  isUpcoming: boolean;
}

/** RSC which caches a carousel of TMDB's most popular movies or shows. */
async function TMDBDiscoverContent({
  type,
  isUpcoming,
}: TMDBDiscoverSlotProps) {
  "use cache";

  cacheLife("hours");

  const { data } = await query({
    query: GET_TMDB_DISCOVER,
    variables: { type, isUpcoming },
  });

  if (!data?.tmdbDiscover) {
    throw new Error(`Failed to load popular ${type}s`);
  }

  return <ListCarousel items={data.tmdbDiscover} ignoreAnimation />;
}

async function TMDBDiscoverLoader(props: TMDBDiscoverSlotProps) {
  await io();

  return <TMDBDiscoverContent {...props} />;
}

function TMDBDiscoverSlot(props: TMDBDiscoverSlotProps) {
  return (
    <ErrorFallback
      message={`Unable to load ${props.isUpcoming ? "upcoming" : "popular"} ${props.type}s.`}
    >
      <Suspense fallback={<ListCarouselSkeleton />}>
        <TMDBDiscoverLoader {...props} />
      </Suspense>
    </ErrorFallback>
  );
}

/** The most popular movies and shows on TMDB. */
export function TMDBPopular() {
  return (
    <ToggledSection
      title="Popular"
      options={mediaTypeOptions}
      slots={{
        movie: <TMDBDiscoverSlot type="movie" isUpcoming={false} />,
        show: <TMDBDiscoverSlot type="show" isUpcoming={false} />,
      }}
      viewAllHrefs={{
        movie: "/lists/popular/movies",
        show: "/lists/popular/shows",
      }}
    />
  );
}

/** The movies and shows still to come out, by how popular they are already. */
export function TMDBUpcoming() {
  return (
    <ToggledSection
      title="Upcoming"
      options={mediaTypeOptions}
      slots={{
        movie: <TMDBDiscoverSlot type="movie" isUpcoming />,
        show: <TMDBDiscoverSlot type="show" isUpcoming />,
      }}
      viewAllHrefs={{
        movie: "/lists/upcoming/movies",
        show: "/lists/upcoming/shows",
      }}
    />
  );
}
