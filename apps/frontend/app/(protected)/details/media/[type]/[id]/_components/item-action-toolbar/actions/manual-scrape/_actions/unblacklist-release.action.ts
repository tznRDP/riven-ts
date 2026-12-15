"use server";

import { z } from "zod";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { UNBLACKLIST_STREAM } from "../_mutations/unblacklist-stream.mutation.ts";

const inputSchema = z.object({
  infoHash: z.hash("sha1"),
});

/** Takes a release off the blacklist, without downloading it. */
export const unblacklistRelease = permissionActionClient
  .metadata({ permissions: { item: ["scrape"] } })
  .inputSchema(inputSchema)
  .action(async ({ parsedInput: { infoHash } }) => {
    const { data } = await getClient().mutate({
      mutation: UNBLACKLIST_STREAM,
      variables: { infoHash },
    });

    if (!data?.unblacklistStream) {
      throw new Error("Failed to take the release off the blacklist");
    }

    return { success: true };
  });
