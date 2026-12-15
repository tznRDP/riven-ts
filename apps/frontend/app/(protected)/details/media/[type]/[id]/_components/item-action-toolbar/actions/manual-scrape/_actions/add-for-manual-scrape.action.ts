"use server";

import { CombinedGraphQLErrors } from "@apollo/client";
import { returnValidationErrors } from "next-safe-action";
import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { REQUEST_ITEM_FOR_MANUAL_SCRAPE } from "../_mutations/request-item-for-manual-scrape.mutation.ts";

const inputSchema = z.object({
  type: z.enum(["movie", "show"]),
  tmdbId: z.string().min(1).optional(),
  tvdbId: z.string().min(1).optional(),
  /** For a season or an episode: only its season is added */
  seasonNumber: z.int().nonnegative().optional(),
  episodeNumber: z.int().nonnegative().optional(),
});

export type AddForManualScrapeInput = z.infer<typeof inputSchema>;

/**
 * Adds a movie or a show that isn't in the library yet, paused, for a manual
 * scrape: Riven indexes it, and leaves it at that. Returns the ID of the item
 * to scrape: the movie or the show, or the season or episode given. Riven's
 * reason for refusing it is returned as a validation error.
 */
export const addForManualScrape = permissionActionClient
  .metadata({ permissions: { item: ["request", "scrape"] } })
  .inputSchema(inputSchema)
  .action(
    async ({
      parsedInput: { type, tmdbId, tvdbId, seasonNumber, episodeNumber },
      ctx,
    }) => {
      const result = await getClient()
        .mutate({
          mutation: REQUEST_ITEM_FOR_MANUAL_SCRAPE,
          variables: {
            input: {
              type,
              ...(tmdbId && { tmdbId }),
              ...(tvdbId && { tvdbId }),
              requestedBy: ctx.auth.user.email,
              ...(seasonNumber !== undefined && {
                requestedSeasons: [seasonNumber],
              }),
            },
            ...(seasonNumber !== undefined && { seasonNumber }),
            ...(episodeNumber !== undefined && { episodeNumber }),
          },
        })
        .catch((error: unknown) => {
          if (CombinedGraphQLErrors.is(error)) {
            return returnValidationErrors(inputSchema, {
              _errors: error.errors.map(({ message }) => message),
            });
          }

          throw error;
        });

      const mediaItemId = result.data?.requestItemForManualScrape;

      if (!mediaItemId) {
        throw new Error("Failed to add the item for a manual scrape");
      }

      return { mediaItemId };
    },
  );
