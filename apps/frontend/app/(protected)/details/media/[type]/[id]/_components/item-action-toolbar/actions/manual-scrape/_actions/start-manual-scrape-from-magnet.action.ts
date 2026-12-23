"use server";

import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { CombinedGraphQLErrors } from "@apollo/client";
import { returnValidationErrors } from "next-safe-action";
import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { ADD_MAGNET_RELEASE } from "../_mutations/add-magnet-release.mutation.ts";
import { START_MANUAL_SCRAPE } from "../_mutations/start-manual-scrape.mutation.ts";

const inputSchema = z.object({
  mediaItemId: UUID,
  magnet: z.string().trim().min(1, "Paste a magnet link or an info hash"),
});

/**
 * Adds a release to an item from a magnet link, or a bare info hash, and
 * downloads it. Returns the ID to follow how that goes with. Riven's reason
 * for refusing the link is returned as the magnet's validation error.
 */
export const startManualScrapeFromMagnet = permissionActionClient
  .metadata({ permissions: { item: ["scrape"] } })
  .inputSchema(inputSchema)
  .action(async ({ parsedInput: { mediaItemId, magnet } }) => {
    const client = getClient();
    const result = await client
      .mutate({
        mutation: ADD_MAGNET_RELEASE,
        variables: { mediaItemId, magnet },
      })
      .catch((error: unknown) => {
        if (CombinedGraphQLErrors.is(error)) {
          return returnValidationErrors(inputSchema, {
            magnet: { _errors: error.errors.map(({ message }) => message) },
          });
        }

        throw error;
      });

    const infoHash = result.data?.addMagnetRelease;

    if (!infoHash) {
      throw new Error("Failed to add the release from the magnet link");
    }

    const { data } = await client.mutate({
      mutation: START_MANUAL_SCRAPE,
      variables: { input: { mediaItemId, infoHash } },
    });

    if (!data?.startManualScrape) {
      throw new Error("Failed to start the manual scrape");
    }

    return { attemptId: data.startManualScrape };
  });
