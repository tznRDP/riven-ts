import { HttpResponse } from "msw/http";

import { ON_ITEM_REQUEST_CHANGED } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/_subscriptions/on-item-request-changed.subscription.ts";
import { GET_GUEST_STARS } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/get-guest-stars.query.ts";
import { GET_SEASON } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/get-season.query.ts";
import { ON_SEASON_IN_LIBRARY_UPDATED } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_subscriptions/on-season-in-library-updated.subscription.ts";
import { ON_SEASON_UPDATED } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_subscriptions/on-season-updated.subscription.ts";
import { api } from "#mocks/graphql.ts";

import type { GetGuestStarsQuery } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/get-guest-stars.query.typegen.ts";
import type { GetSeasonQuery } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/get-season.query.typegen.ts";
import type { SeasonInLibraryFragment } from "#app/(protected)/details/media/[type]/[id]/_components/item-seasons/_queries/season-in-library.fragment.typegen.ts";

type IndexedSeason = NonNullable<GetSeasonQuery["tmdbItem"]["season"]>;

type GuestStars = NonNullable<
  NonNullable<GetGuestStarsQuery["tmdbItem"]["season"]>["episode"]
>["guestStars"];

interface MockSeasonOptions {
  /** The season in the library, or `null` for one that hasn't been requested. */
  mediaItem?: SeasonInLibraryFragment | null;
  /** The guest stars by episode number. Episodes left out have none. */
  guestStars?: Map<number, GuestStars>;
  /**
   * Riven only shows the releases the files came from to admins. Anyone else
   * gets an error for each, and the rest of the answer without them.
   */
  asAdmin?: boolean;
}

export const countCompletedEpisodes = ({ episodes }: SeasonInLibraryFragment) =>
  episodes.filter(({ state }) => state === "completed").length;

const withoutReleases = (
  season: SeasonInLibraryFragment,
): SeasonInLibraryFragment => ({
  ...season,
  activeStream: null,
  episodes: season.episodes.map((episode) => ({
    ...episode,
    activeStream: null,
  })),
});

/**
 * Mocks what the page asks for when one of a show's seasons opens: the season
 * and its episodes, what the library has of them, their guest stars, and the
 * subscriptions to their changes.
 *
 * @returns The mocked handlers, and a function that changes the season in the
 * library, or puts it there, as Riven does in the background
 */
export function mockSeason(
  season: IndexedSeason,
  {
    mediaItem = null,
    guestStars = new Map(),
    asAdmin = true,
  }: MockSeasonOptions = {},
) {
  let current = mediaItem;

  const seasonSubscribers = new Set<
    (season: SeasonInLibraryFragment) => void
  >();
  const requestSubscribers = new Set<() => void>();
  const itemRequestId = crypto.randomUUID();

  const errors = asAdmin
    ? undefined
    : [
        {
          message: "Access denied! You don't have permission for this action!",
        },
      ];
  const toViewer = (item: SeasonInLibraryFragment) =>
    asAdmin ? item : withoutReleases(item);

  return {
    updateMediaItem(updated: SeasonInLibraryFragment) {
      const isNew = !current;

      current = updated;

      for (const notify of seasonSubscribers) {
        notify(updated);
      }

      if (isNew) {
        for (const notify of requestSubscribers) {
          notify();
        }
      }
    },
    handlers: [
      api.query(GET_SEASON, ({ variables }) => {
        // Another mocked season may be the one that's asked for
        if (variables.number !== season.number) {
          return undefined;
        }

        return HttpResponse.json({
          data: {
            tmdbItem: {
              __typename: "TmdbIndexerData",
              id: variables.id,
              type: "show",
              season,
            },
            itemRequestByExternalIds: current && {
              __typename: "ItemRequest",
              id: itemRequestId,
              seasons: [season.number],
              mediaItem: toViewer(current),
            },
          },
          ...(current && errors && { errors }),
        });
      }),
      api.query(GET_GUEST_STARS, ({ variables }) => {
        const episode = season.episodes.find(
          ({ number }) => number === variables.episodeNumber,
        );

        if (variables.seasonNumber !== season.number || !episode) {
          return undefined;
        }

        return HttpResponse.json({
          data: {
            tmdbItem: {
              __typename: "TmdbIndexerData",
              id: variables.id,
              type: "show",
              season: {
                __typename: "IndexerSeason",
                id: season.id,
                episode: {
                  __typename: "IndexerEpisode",
                  id: episode.id,
                  guestStars: guestStars.get(episode.number) ?? null,
                },
              },
            },
          },
        });
      }),
      api.subscription(
        ON_SEASON_IN_LIBRARY_UPDATED,
        ({ subscription, finalize }) => {
          const notify = (updated: SeasonInLibraryFragment) => {
            if (subscription.variables.id === updated.id) {
              subscription.publish({
                data: { seasonUpdated: toViewer(updated) },
                ...(errors && { errors }),
              });
            }
          };

          seasonSubscribers.add(notify);

          finalize(() => {
            seasonSubscribers.delete(notify);
          });
        },
      ),
      api.subscription(ON_SEASON_UPDATED, ({ subscription, finalize }) => {
        const notify = (updated: SeasonInLibraryFragment) => {
          if (subscription.variables.id === updated.id) {
            subscription.publish({
              data: {
                seasonUpdated: {
                  __typename: "Season",
                  state: updated.state,
                  completedEpisodeCount: countCompletedEpisodes(updated),
                },
              },
            });
          }
        };

        seasonSubscribers.add(notify);

        finalize(() => {
          seasonSubscribers.delete(notify);
        });
      }),
      api.subscription(
        ON_ITEM_REQUEST_CHANGED,
        ({ subscription, finalize }) => {
          const notify = () => {
            subscription.publish({
              data: { itemRequestChanged: itemRequestId },
            });
          };

          requestSubscribers.add(notify);

          finalize(() => {
            requestSubscribers.delete(notify);
          });
        },
      ),
    ],
  };
}
