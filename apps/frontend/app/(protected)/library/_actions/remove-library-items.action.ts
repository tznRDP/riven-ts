"use server";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { REMOVE_LIBRARY_ITEMS } from "../_mutations/remove-library-items.mutation.ts";
import { LibraryItemBatch } from "../_schemas/library-item-batch.schema.ts";

/** Removes the items from the library, with their files. */
export const removeLibraryItems = permissionActionClient
  .metadata({ permissions: { item: ["delete"] } })
  .inputSchema(LibraryItemBatch)
  .action(async ({ parsedInput: { mediaItemIds } }) => {
    const { data } = await getClient().mutate({
      mutation: REMOVE_LIBRARY_ITEMS,
      variables: { mediaItemIds },
    });

    if (!data) {
      throw new Error("Failed to remove the items");
    }

    return data.removeMediaItems;
  });
