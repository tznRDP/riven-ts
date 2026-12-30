import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import { authClient } from "#lib/auth/client.ts";
import { query } from "#lib/graphql/client.ts";

import { GET_LIBRARY_ITEMS } from "./_queries/get-library-items.query.ts";
import { LibraryPage } from "./page.client.tsx";

import type { Metadata } from "next";

async function getLibraryItems() {
  "use server";

  const { data } = await query({
    query: GET_LIBRARY_ITEMS,
    variables: {
      type: ["movie", "show"],
      state: MediaItemState.options,
    },
  });

  if (!data?.mediaItems) {
    throw new Error("Failed to fetch library items");
  }

  return data.mediaItems;
}

/** Whether the reader may retry, reset and delete the library's items. */
async function getCanManageItems() {
  const authData = await authClient.getSession({
    fetchOptions: {
      throw: true,
    },
  });

  if (!authData?.user) {
    return false;
  }

  const { data } = await authClient.admin.hasPermission({
    permissions: { item: ["retry", "reset", "delete"] },
    userId: authData.user.id,
  });

  return Boolean(data?.success);
}

export const metadata: Metadata = {
  title: "Library",
};

export default async function Library() {
  const [data, canManageItems] = await Promise.all([
    getLibraryItems(),
    getCanManageItems(),
  ]);

  return (
    <LibraryPage
      items={data.items}
      totalItems={data.totalCount}
      endCursor={data.endCursor}
      hasNextPage={data.hasNextPage}
      canManageItems={canManageItems}
    />
  );
}
