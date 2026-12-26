import { cn } from "cn";
import { DateTime } from "luxon";
import { io } from "next/cache";
import { Suspense } from "react";

import { fly } from "#components/_animations/fly.ts";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";
import { ListCarouselSkeleton } from "#components/list-carousel/list-carousel-skeleton.tsx";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { query } from "#lib/graphql/client.ts";

import { fetchItemSeasons } from "./_data-access/fetch-item-seasons";
import { GET_ITEM_SEASON_STATES } from "./_queries/get-item-season-states.query.ts";
import { ShowSeasons } from "./show-seasons.tsx";

interface ItemSeasonsProps {
  id: string;
  /** The show's title. */
  title: string;
}

async function ItemSeasonsLoader({ id, title }: ItemSeasonsProps) {
  await io();

  // The seasons are cached, so the indexed seasons' states are fetched separately to stay up to date
  const [seasons, { data, error }] = await Promise.all([
    fetchItemSeasons(id),
    query({
      query: GET_ITEM_SEASON_STATES,
      variables: { tvdbId: id },
    }),
  ]);

  if (error) {
    throw error;
  }

  if (!seasons) {
    return <p>No seasons found.</p>;
  }

  const show = data?.itemRequestByExternalIds?.primaryMediaItem;

  return (
    <ShowSeasons
      showId={id}
      showTitle={title}
      seasons={seasons}
      indexedSeasons={show?.__typename === "Show" ? show.seasons : []}
      locale={DateTime.now().locale}
    />
  );
}

export function ItemSeasons({ id, title }: ItemSeasonsProps) {
  return (
    <section
      className={cn(
        `
          mt-8 delay-550 animation-duration-400
          md:mt-12
        `,
        fly,
      )}
    >
      <SectionHeading title="Seasons" />
      <ErrorFallback message="Unable to load seasons information">
        <Suspense fallback={<ListCarouselSkeleton />}>
          <ItemSeasonsLoader id={id} title={title} />
        </Suspense>
      </ErrorFallback>
    </section>
  );
}
