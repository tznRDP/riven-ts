import { cacheLife } from "next/cache";

import { query } from "#lib/graphql/service-client.ts";

import { GET_STUDIO } from "../_queries/get-studio.query.ts";
import { GET_STUDIOS } from "../_queries/get-studios.query.ts";

/** The studios to choose from when there's no search. */
export async function loadStudios() {
  "use cache";

  cacheLife("days");

  const { data } = await query({ query: GET_STUDIOS });

  if (!data) {
    throw new Error("Failed to load the studios from TMDB");
  }

  return data.tmdbWellKnownStudios;
}

export async function loadStudio(id: string) {
  "use cache";

  cacheLife("days");

  const { data } = await query({ query: GET_STUDIO, variables: { id } });

  if (!data) {
    throw new Error("Failed to load the studio from TMDB");
  }

  return data.tmdbStudio;
}
