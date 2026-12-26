import { io } from "next/cache";

import { query } from "#lib/graphql/client.ts";

import { GET_PACK_SOURCE } from "./_queries/get-pack-source.query.ts";
import { summarisePack } from "./summarise-pack.ts";

/**
 * Fetches the pack riven grabbed for a whole show.
 *
 * @param id The Riven ID of the show
 * @returns The pack, or `null` if the show wasn't grabbed as one
 */
export async function fetchPackSource(id: string) {
  await io();

  const { data, error } = await query({
    query: GET_PACK_SOURCE,
    variables: { id },
    // Riven only shows the release to admins, so anyone else gets no pack
    errorPolicy: "all",
  });

  if (error && !data) {
    throw error;
  }

  const item = data?.mediaItemById;

  return item?.__typename === "Show"
    ? summarisePack({
        activeStream: item.activeStream,
        episodes: item.seasons.flatMap(({ episodes }) => episodes),
      })
    : null;
}
