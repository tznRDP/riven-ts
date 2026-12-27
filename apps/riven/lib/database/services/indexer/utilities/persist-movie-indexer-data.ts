import { ItemRequest, Movie } from "@repo/util-plugin-sdk/dto/entities";
import { ItemRequestState } from "@repo/util-plugin-sdk/dto/enums/item-request-state.enum";
import { MediaItemIndexError } from "@repo/util-plugin-sdk/schemas/events/media-item.index.error.event";
import { MediaItemIndexErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.index.incorrect-state.event";

import { validateOrReject } from "class-validator";
import { DateTime } from "luxon";
import assert from "node:assert";

import { getValidationErrorMessage } from "#database/services/core/utilities/get-validation-error-message.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { MediaItemIndexRequestedMovieResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.index.requested.event";

export type MovieIndexData =
  NonNullable<MediaItemIndexRequestedMovieResponse>["item"];

export async function persistMovieIndexerData(
  em: EntityManager,
  item: MovieIndexData,
) {
  const itemRequest = await em.findOneOrFail(ItemRequest, {
    id: item.id,
  });

  const { tmdbId } = itemRequest;

  const existingMovie = tmdbId ? await em.findOne(Movie, { tmdbId }) : null;

  // A paused request is one made for a manual scrape, which is indexed once
  const processableStates = ItemRequestState.extract([
    "requested",
    "unreleased",
    "paused",
  ]);

  // A request fails along with its movie, which is final, or because its movie couldn't be indexed, in which case
  // this is the data it was missing
  const hasFailedToIndex =
    itemRequest.state === "failed" &&
    (!existingMovie || existingMovie.state === "unreleased");

  assert.ok(
    hasFailedToIndex || processableStates.safeParse(itemRequest.state).success,
    new MediaItemIndexErrorIncorrectState({
      item: itemRequest,
    }),
  );

  if (!tmdbId) {
    throw new MediaItemIndexError({
      item: itemRequest,
      error:
        "Item request is missing tmdbId, cannot persist movie indexer data",
    });
  }

  try {
    const releaseDate = item.releaseDate
      ? DateTime.fromISO(item.releaseDate)
      : null;

    const mediaItem = em.create(Movie, {
      title: item.title,
      fullTitle: item.title,
      imdbId: item.imdbId ?? itemRequest.imdbId ?? null,
      tmdbId,
      contentRating: item.contentRating,
      rating: item.rating ?? null,
      posterPath: item.posterUrl ?? null,
      releaseDate: releaseDate?.toJSDate() ?? null,
      country: item.country ?? null,
      language: item.language ?? null,
      aliases: item.aliases ?? null,
      genres: item.genres,
      itemRequest,
      runtime: item.runtime,
      isRequested: true, // Movies will always be considered to be requested
      year: releaseDate?.year ?? null,
      indexedAt: DateTime.utc().toJSDate(),
    });

    if (existingMovie) {
      mediaItem.id = existingMovie.id;
    }

    await validateOrReject(mediaItem);

    await em.upsert(Movie, mediaItem, {
      onConflictExcludeFields: ["createdAt", "indexedAt", "scrapedAt"],
    });

    em.assign(itemRequest, {
      state: mediaItem.isReleased ? "completed" : "unreleased",
      // Fill in any missing external IDs
      imdbId: itemRequest.imdbId ?? mediaItem.imdbId ?? null,
      tmdbId: itemRequest.tmdbId ?? mediaItem.tmdbId,
    });

    return {
      item: mediaItem,
      isReindex: Boolean(existingMovie),
    };
  } catch (error) {
    throw new MediaItemIndexError({
      item: itemRequest,
      error: getValidationErrorMessage(error),
    });
  }
}
