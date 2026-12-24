"use server";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { RESET_LIBRARY_ITEMS } from "../_mutations/reset-library-items.mutation.ts";
import { LibraryItemBatch } from "../_schemas/library-item-batch.schema.ts";

/** Removes the items' files and releases, and has Riven start over on them. */
export const resetLibraryItems = permissionActionClient
  .metadata({ permissions: { item: ["reset"] } })
  .inputSchema(LibraryItemBatch)
  .action(async ({ parsedInput: { mediaItemIds } }) => {
    const { data } = await getClient().mutate({
      mutation: RESET_LIBRARY_ITEMS,
      variables: { mediaItemIds },
    });

    if (!data) {
      throw new Error("Failed to reset the items");
    }

    return data.resetMediaItems;
  });
