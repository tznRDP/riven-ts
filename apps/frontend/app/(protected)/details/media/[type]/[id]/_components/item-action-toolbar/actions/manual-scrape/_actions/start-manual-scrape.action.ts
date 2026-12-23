"use server";

import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { START_MANUAL_SCRAPE } from "../_mutations/start-manual-scrape.mutation.ts";

const inputSchema = z.object({
  mediaItemId: UUID,
  infoHash: z.hash("sha1"),
  /** For a show, a season or an episode: the files as mapped in the Files step */
  files: z
    .array(
      z.object({
        path: z.string().min(1),
        seasonNumber: z.int().nonnegative(),
        episodeNumbers: z.array(z.int().nonnegative()).min(1),
      }),
    )
    .min(1)
    .optional(),
});

/**
 * Downloads a release Riven already has for an item, picked by hand, with its
 * files mapped to episodes by hand, if they were. Returns the ID to follow how
 * that goes with.
 */
export const startManualScrape = permissionActionClient
  .metadata({ permissions: { item: ["scrape"] } })
  .inputSchema(inputSchema)
  .action(async ({ parsedInput: { mediaItemId, infoHash, files } }) => {
    const { data } = await getClient().mutate({
      mutation: START_MANUAL_SCRAPE,
      variables: { input: { mediaItemId, infoHash, ...(files && { files }) } },
    });

    if (!data?.startManualScrape) {
      throw new Error("Failed to start the manual scrape");
    }

    return { attemptId: data.startManualScrape };
  });
