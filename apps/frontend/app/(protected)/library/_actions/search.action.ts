"use server";

import { getClient } from "#lib/graphql/client.ts";
import { loggedInActionClient } from "#lib/server-actions/action-client.ts";

import { GET_LIBRARY_ITEMS } from "../_queries/get-library-items.query";
import { LibrarySearchForm } from "../_schemas/library-search.form-schema";
import { toLibraryFilter } from "../_utilities/to-library-filter.ts";

export const searchLibrary = loggedInActionClient
  .inputSchema(LibrarySearchForm)
  .action(async ({ parsedInput }) => {
    const { data } = await getClient().query({
      query: GET_LIBRARY_ITEMS,
      // Something may just have been done to the items
      fetchPolicy: "network-only",
      variables: {
        ...toLibraryFilter(parsedInput),
        sort: parsedInput.sort,
        after: parsedInput.after ?? null,
        ...(parsedInput.itemsPerPage && {
          itemsPerPage: parsedInput.itemsPerPage,
        }),
      },
    });

    if (!data?.mediaItems) {
      throw new Error("Failed to fetch library items");
    }

    return data.mediaItems;
  });
