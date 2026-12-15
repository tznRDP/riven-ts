"use server";

import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { RESCRAPE_RELEASES } from "../_mutations/rescrape-releases.mutation.ts";

const inputSchema = z.object({
  mediaItemId: UUID,
});

/**
 * Asks the scrapers for an item's releases again, and returns how many of
 * the ones they found Riven didn't have.
 */
export const rescrapeReleases = permissionActionClient
  .metadata({ permissions: { item: ["scrape"] } })
  .inputSchema(inputSchema)
  .action(async ({ parsedInput: { mediaItemId } }) => {
    const { data } = await getClient().mutate({
      mutation: RESCRAPE_RELEASES,
      variables: { mediaItemId },
    });

    if (!data) {
      throw new Error("Failed to re-scrape the releases");
    }

    return { newCount: data.rescrapeReleases };
  });
