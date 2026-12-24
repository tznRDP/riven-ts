"use server";

import { getClient } from "#lib/graphql/client.ts";
import { loggedInActionClient } from "#lib/server-actions/action-client.ts";

import { GET_LIBRARY_ITEM_IDS } from "../_queries/get-library-item-ids.query.ts";
import { LibrarySearchForm } from "../_schemas/library-search.form-schema.ts";
import { toLibraryFilter } from "../_utilities/to-library-filter.ts";

/** Gets the IDs of every item that matches a search, also those not loaded yet. */
export const getLibraryItemIds = loggedInActionClient
  .inputSchema(LibrarySearchForm)
  .action(async ({ parsedInput }) => {
    const { data } = await getClient().query({
      query: GET_LIBRARY_ITEM_IDS,
      fetchPolicy: "network-only",
      variables: toLibraryFilter(parsedInput),
    });

    if (!data) {
      throw new Error("Failed to select every item");
    }

    return data.mediaItemIds;
  });
