"use server";

import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { START_MANUAL_SCRAPE } from "../_mutations/start-manual-scrape.mutation.ts";

const inputSchema = z.object({
  mediaItemId: UUID,
  infoHash: z.hash("sha1"),
});

/** Downloads a release Riven already has for an item, picked by hand. */
export const startManualScrape = permissionActionClient
  .metadata({ permissions: { item: ["scrape"] } })
  .inputSchema(inputSchema)
  .action(async ({ parsedInput: input }) => {
    const { data } = await getClient().mutate({
      mutation: START_MANUAL_SCRAPE,
      variables: { input },
    });

    if (!data?.startManualScrape) {
      throw new Error("Failed to start the manual scrape");
    }

    return { success: true };
  });
