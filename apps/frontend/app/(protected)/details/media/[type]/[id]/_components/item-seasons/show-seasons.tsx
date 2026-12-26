"use client";

import { useApolloClient } from "@apollo/client/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "#components/_ui/carousel.tsx";
import { ErrorFallback } from "#components/error-fallback/error-fallback.tsx";

import { OpenSeason } from "./_components/open-season/open-season.tsx";
import { LiveSeasonCard } from "./_components/season-card/season-card.client.tsx";
import { SeasonCard } from "./_components/season-card/season-card.tsx";
import { useFadeOut } from "./_hooks/use-fade-out.ts";
import { useOpenPart } from "./_hooks/use-open-part.ts";
import { useRestingPointer } from "./_hooks/use-resting-pointer.ts";
import { createSeasonQuery } from "./_utilities/create-season-query.ts";
import { formatSeasonTitle } from "./_utilities/format-season-title.ts";
import { isPlainClick } from "./_utilities/is-plain-click.ts";
import { toShowAddress } from "./_utilities/show-address.ts";

import type { CarouselApi } from "#components/_ui/carousel.tsx";
import type { SeasonState } from "./_components/season-card/season-card.tsx";
import type { fetchItemSeasons } from "./_data-access/fetch-item-seasons.ts";
import type { ComponentProps } from "react";

type Season = NonNullable<Awaited<ReturnType<typeof fetchItemSeasons>>>[number];

type IndexedSeason = SeasonState & { id: string; number: number };

interface ShowSeasonsProps {
  /** The TVDB ID of the show. */
  showId: string;
  showTitle: string;
  seasons: Season[];
  /** The seasons that have been indexed. */
  indexedSeasons: IndexedSeason[];
  /** The locale of the page's other dates, as the browser may have one of its own. */
  locale: string;
}

interface SeasonPosterProps extends Pick<
  ComponentProps<typeof SeasonCard>,
  "isAside" | "isOpen"
> {
  showId: string;
  season: Season;
  indexedSeason: IndexedSeason | undefined;
  onToggle: () => void;
}

function SeasonPoster({
  showId,
  season,
  indexedSeason,
  isAside,
  isOpen,
  onToggle,
}: SeasonPosterProps) {
  const client = useApolloClient();
  const restingPointer = useRestingPointer(() => {
    void client.query(createSeasonQuery(showId, season.number));
  });

  const cardProps = {
    title: formatSeasonTitle(season.number),
    posterUrl: season.posterUrl,
    episodeCount: season.episodeCount,
    href: toShowAddress(showId, {
      season: isOpen ? null : season.number,
      episode: null,
    }),
    isAside,
    isOpen,
    onClick(event) {
      if (isPlainClick(event)) {
        event.preventDefault();
        onToggle();
      }
    },
  } as const satisfies ComponentProps<typeof SeasonCard>;

  return (
    <CarouselItem className="basis-auto" {...restingPointer}>
      {indexedSeason ? (
        <LiveSeasonCard
          {...cardProps}
          mediaItemId={indexedSeason.id}
          initialSeason={indexedSeason}
        />
      ) : (
        <SeasonCard {...cardProps} />
      )}
    </CarouselItem>
  );
}

/**
 * A show's seasons as a row of posters, which open below it on the page
 * without loading another one.
 */
export function ShowSeasons({
  showId,
  showTitle,
  seasons,
  indexedSeasons,
  locale,
}: ShowSeasonsProps) {
  const { open, openPart } = useOpenPart(showId);
  const openSeason = useRef<HTMLDivElement>(null);
  const shown = useFadeOut(open, openSeason);
  const shownSeason = seasons.find(({ number }) => number === shown.season);
  const hasOpenSeason = seasons.some(({ number }) => number === open.season);
  const indexedSeasonsByNumber = new Map(
    indexedSeasons.map((season) => [season.number, season]),
  );

  const [carousel, setCarousel] = useState<CarouselApi>();

  const scrollToPoster = useEffectEvent((api: CarouselApi) => {
    const index = seasons.findIndex(({ number }) => number === open.season);
    const position = api
      ?.internalEngine()
      .slideRegistry.findIndex((slides) => slides.includes(index));

    if (position !== undefined && position > 0) {
      api?.scrollTo(position, true);
    }
  });

  // A link can open a season whose poster is further along than fits on the screen
  useEffect(() => {
    scrollToPoster(carousel);
  }, [carousel]);

  return (
    <>
      {/* With some room around the posters, as the carousel would cut off the ring of the one that's open */}
      <Carousel
        className="-m-1"
        opts={{ dragFree: true, slidesToScroll: "auto" }}
        setApi={setCarousel}
      >
        <CarouselContent className="-ml-3 py-1">
          {seasons.map((season) => {
            const isOpen = season.number === open.season;

            return (
              <SeasonPoster
                key={season.id}
                showId={showId}
                season={season}
                indexedSeason={indexedSeasonsByNumber.get(season.number)}
                isAside={hasOpenSeason && !isOpen}
                isOpen={isOpen}
                onToggle={() => {
                  openPart({
                    season: isOpen ? null : season.number,
                    episode: null,
                  });
                }}
              />
            );
          })}
        </CarouselContent>
      </Carousel>
      {shownSeason && (
        <div key={shownSeason.number} ref={openSeason}>
          <ErrorFallback
            className="
              mt-8
              md:mt-12
            "
            message="Unable to load the season"
          >
            <OpenSeason
              showId={showId}
              showTitle={showTitle}
              seasonNumber={shownSeason.number}
              episodeCount={shownSeason.episodeCount}
              initialState={indexedSeasonsByNumber.get(shownSeason.number)}
              seasons={seasons}
              openEpisode={shown.episode}
              onOpenEpisodeChange={(episode) => {
                openPart({ season: shownSeason.number, episode });
              }}
              isLinked={shown.isLinked}
              locale={locale}
            />
          </ErrorFallback>
        </div>
      )}
    </>
  );
}
