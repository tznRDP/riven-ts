import { cacheLife, io } from "next/cache";
import { Suspense } from "react";

import { loadDiscoverPage } from "#app/(protected)/_data-access/load-discover-page.ts";
import {
  onlyFor,
  titleTypeOptions,
} from "#app/(protected)/_utilities/title-types.ts";
import {
  titleLists,
  toListAddress,
} from "#app/(protected)/lists/_utilities/title-lists.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { ListCarousel } from "#components/list-carousel/list-carousel.tsx";
import { query } from "#lib/graphql/service-client.ts";

import { ToggledSection } from "../toggled-section.tsx";

import type { TitleType } from "#app/(protected)/_utilities/title-types.ts";

interface TMDBDiscoverSlotProps {
  list: "popular" | "upcoming";
  type: TitleType;
}

/** RSC which caches a carousel of TMDB's most popular movies and shows. */
async function TMDBDiscoverContent({ list, type }: TMDBDiscoverSlotProps) {
  "use cache";

  cacheLife("hours");

  const filters = { isUpcoming: list === "upcoming" };

  return (
    <ListCarousel
      items={await loadDiscoverPage(
        query,
        onlyFor(type, { movie: filters, show: filters }),
      )}
      ignoreAnimation
    />
  );
}

async function TMDBDiscoverLoader(props: TMDBDiscoverSlotProps) {
  await io();

  return <TMDBDiscoverContent {...props} />;
}

function TMDBDiscoverSlot(props: TMDBDiscoverSlotProps) {
  return (
    <ErrorFallback message={`Unable to load what's ${props.list}.`}>
      <Suspense fallback={<ListCarouselSkeleton />}>
        <TMDBDiscoverLoader {...props} />
      </Suspense>
    </ErrorFallback>
  );
}

function TMDBDiscoverSection({ list }: Pick<TMDBDiscoverSlotProps, "list">) {
  return (
    <ToggledSection
      title={titleLists[list].title}
      options={titleTypeOptions}
      slots={{
        all: <TMDBDiscoverSlot list={list} type="all" />,
        movie: <TMDBDiscoverSlot list={list} type="movie" />,
        show: <TMDBDiscoverSlot list={list} type="show" />,
      }}
      viewAllHrefs={{
        all: toListAddress(list),
        movie: toListAddress(list, { type: "movie" }),
        show: toListAddress(list, { type: "show" }),
      }}
    />
  );
}

/** The most popular movies and shows on TMDB. */
export function TMDBPopular() {
  return <TMDBDiscoverSection list="popular" />;
}

/** The movies and shows still to come out, by how popular they are already. */
export function TMDBUpcoming() {
  return <TMDBDiscoverSection list="upcoming" />;
}
