"use client";

import { useQuery, useSubscription } from "@apollo/client/react";
import { cn } from "cn";
import { DateTime } from "luxon";
import { useRef } from "react";

import { fade } from "#components/_animations/fade.ts";
import { SectionHeading } from "#components/media/section-heading/section-heading.tsx";
import { StatusBadge } from "#components/media/status-badge/status-badge.tsx";
import { LiveContentProvider } from "#components/providers/live-content-provider.tsx";

import { ON_ITEM_REQUEST_CHANGED } from "../../../item-action-toolbar/_subscriptions/on-item-request-changed.subscription.ts";
import { ItemActions } from "../../../item-action-toolbar/item-actions.tsx";
import { PackSource } from "../../../source-file/pack-source.tsx";
import { summarisePack } from "../../../source-file/summarise-pack.ts";
import { useScrollToSeason } from "../../_hooks/use-scroll-to-season.ts";
import { ON_SEASON_IN_LIBRARY_UPDATED } from "../../_subscriptions/on-season-in-library-updated.subscription.ts";
import { createSeasonQuery } from "../../_utilities/create-season-query.ts";
import { formatSeasonTitle } from "../../_utilities/format-season-title.ts";
import { EpisodeList } from "../episode-list/episode-list.tsx";
import { SeasonSkeleton } from "./season-skeleton.tsx";

import type { ItemActionsProps } from "../../../item-action-toolbar/item-actions.tsx";
import type { GetSeasonQuery } from "../../_queries/get-season.query.typegen.ts";
import type { SeasonState } from "../season-card/season-card.tsx";

interface OpenSeasonProps extends Pick<ItemActionsProps, "seasons"> {
  showId: string;
  showTitle: string;
  seasonNumber: number;
  episodeCount: number;
  /** The season's state as its poster has it, to show until the season itself is there. */
  initialState: SeasonState | undefined;
  /** The number of the episode that's open, if one is. */
  openEpisode: number | null;
  /** Called with the number of the episode to open, or `null` to close the open one. */
  onOpenEpisodeChange: (episode: number | null) => void;
  /** Whether a link opened it, rather than a click on the page. */
  isLinked: boolean;
  /** The locale to write the episodes' dates in. */
  locale: string;
}

/** How many episodes a season has, and the year it started, like `9 episodes • 2021`. */
function formatSeasonDetails({
  episodes,
}: NonNullable<GetSeasonQuery["tmdbItem"]["season"]>) {
  const firstAirDate = episodes.find(({ airDate }) => airDate)?.airDate;

  return [
    `${episodes.length.toString()} ${episodes.length === 1 ? "episode" : "episodes"}`,
    firstAirDate &&
      DateTime.fromISO(firstAirDate, { zone: "utc" }).year.toString(),
  ]
    .filter(Boolean)
    .join(" • ");
}

/**
 * A show's season as it opens under the show's posters: its state, what can be
 * done with it, the pack riven grabbed it in, and its episodes. It follows any
 * changes to it in the library.
 */
export function OpenSeason({
  showId,
  showTitle,
  seasonNumber,
  episodeCount,
  initialState,
  seasons,
  openEpisode,
  onOpenEpisodeChange,
  isLinked,
  locale,
}: OpenSeasonProps) {
  const section = useRef<HTMLElement>(null);
  const { query, ...options } = createSeasonQuery(showId, seasonNumber);
  const { data, error, loading, refetch } = useQuery(query, {
    ...options,
    // What it was like the last time it was open may have changed since
    fetchPolicy: "cache-and-network",
  });

  if (error && !data) {
    throw error;
  }

  const season = data?.tmdbItem.season;
  const itemRequest = data?.itemRequestByExternalIds;
  const mediaItem =
    itemRequest?.mediaItem?.__typename === "Season"
      ? itemRequest.mediaItem
      : undefined;

  // Each update goes into the cache, where the query above picks it up
  useSubscription(ON_SEASON_IN_LIBRARY_UPDATED, {
    variables: { id: mediaItem?.id ?? "" },
    skip: !mediaItem,
    errorPolicy: "all",
    ignoreResults: true,
  });

  // Requesting the season puts it in the library, and removing the request takes it out
  useSubscription(ON_ITEM_REQUEST_CHANGED, {
    variables: { tvdbId: showId },
    ignoreResults: true,
    onData() {
      void refetch();
    },
  });

  useScrollToSeason(section, {
    isLinked,
    isLoaded: Boolean(season),
    openEpisode,
  });

  const state = data ? mediaItem : initialState;
  const pack = mediaItem && summarisePack(mediaItem);

  return (
    <section
      ref={section}
      className="
        mt-8
        md:mt-12
      "
    >
      <LiveContentProvider>
        <div className={fade}>
          <SectionHeading title={formatSeasonTitle(seasonNumber)}>
            <StatusBadge
              {...(state
                ? { isRequested: state.isRequested, state: state.state }
                : { isRequested: false })}
            />
          </SectionHeading>
        </div>
        {season && (
          <>
            <div
              className={cn(
                `
                  grid grid-cols-1 gap-4
                  details-wide:grid-cols-[minmax(0,1fr)_40rem]
                  details-wide:gap-6
                `,
                fade,
              )}
            >
              <div className="flex min-w-0 flex-col gap-4">
                <ItemActions
                  title={season.title}
                  showTitle={showTitle}
                  mediaType="season"
                  seasonNumber={seasonNumber}
                  externalIds={{ tvdbId: showId }}
                  itemRequest={itemRequest}
                  mediaItem={mediaItem}
                  seasons={seasons}
                />
                <p className="text-sm text-muted-foreground">
                  {formatSeasonDetails(season)}
                </p>
                {season.overview && (
                  <p
                    className="
                      max-w-4xl text-base/relaxed text-muted-foreground
                    "
                  >
                    {season.overview}
                  </p>
                )}
              </div>
              {pack && (
                <div
                  className="
                    max-w-4xl min-w-0 border-t border-foreground/10 pt-4 text-sm
                    details-wide:max-w-none details-wide:border-t-0
                    details-wide:border-l details-wide:pt-0 details-wide:pl-8
                  "
                >
                  <PackSource pack={pack} variant="aside" />
                </div>
              )}
            </div>
            <EpisodeList
              className="mt-5"
              showId={showId}
              showTitle={showTitle}
              seasonNumber={seasonNumber}
              episodes={season.episodes}
              mediaItems={mediaItem?.episodes ?? []}
              itemRequest={itemRequest}
              seasons={seasons}
              openEpisode={openEpisode}
              onOpenChange={onOpenEpisodeChange}
              locale={locale}
            />
          </>
        )}
        {!season &&
          (loading ? (
            <SeasonSkeleton episodeCount={episodeCount} />
          ) : (
            <p className="text-muted-foreground">No episodes found.</p>
          ))}
      </LiveContentProvider>
    </section>
  );
}
