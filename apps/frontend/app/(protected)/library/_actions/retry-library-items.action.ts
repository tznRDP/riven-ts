"use server";

import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

import { RETRY_LIBRARY_ITEMS } from "../_mutations/retry-library-items.mutation.ts";
import { LibraryItemBatch } from "../_schemas/library-item-batch.schema.ts";

/** Has Riven look again for what the items are missing. It keeps the files they have. */
export const retryLibraryItems = permissionActionClient
  .metadata({ permissions: { item: ["retry"] } })
  .inputSchema(LibraryItemBatch)
  .action(async ({ parsedInput: { mediaItemIds } }) => {
    const { data } = await getClient().mutate({
      mutation: RETRY_LIBRARY_ITEMS,
      variables: { mediaItemIds },
    });

    if (!data) {
      throw new Error("Failed to retry the items");
    }

    return data.retryMediaItems;
  });
