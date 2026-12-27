import { cacheLife, io } from "next/cache";
import { Suspense } from "react";

import { loadTrendingPage } from "#app/(protected)/_data-access/load-trending-page.ts";
import {
  toListAddress,
  trendingTimeOptions,
} from "#app/(protected)/lists/_utilities/title-lists.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { query } from "#lib/graphql/service-client.ts";

import { ToggledSection } from "../toggled-section.tsx";

import type { TmdbTrendingTimeWindow } from "#app/_types/__generated__/graphql.ts";

interface TMDBTrendingSlotProps {
  timeWindow: TmdbTrendingTimeWindow;
}

/** RSC which caches a carousel of what's trending on TMDB in a time window. */
async function TMDBTrendingContent({ timeWindow }: TMDBTrendingSlotProps) {
  "use cache";

  cacheLife("hours");

  return (
    <ListCarousel
      items={await loadTrendingPage(query, { type: "all", timeWindow })}
      ignoreAnimation
    />
  );
}

async function TMDBTrendingLoader(props: TMDBTrendingSlotProps) {
  await io();

  return <TMDBTrendingContent {...props} />;
}

function TMDBTrendingSlot(props: TMDBTrendingSlotProps) {
  return (
    <ErrorFallback message="Unable to load what's trending.">
      <Suspense fallback={<ListCarouselSkeleton />}>
        <TMDBTrendingLoader {...props} />
      </Suspense>
    </ErrorFallback>
  );
}

/** The movies and shows trending on TMDB, today or this week. */
export function TMDBTrending() {
  return (
    <ToggledSection
      title="Trending"
      options={trendingTimeOptions}
      slots={{
        day: <TMDBTrendingSlot timeWindow="day" />,
        week: <TMDBTrendingSlot timeWindow="week" />,
      }}
      viewAllHrefs={{
        day: toListAddress("trending"),
        week: toListAddress("trending", { time: "week" }),
      }}
    />
  );
}
