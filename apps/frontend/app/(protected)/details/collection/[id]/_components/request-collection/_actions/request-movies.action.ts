"use server";

import { z } from "zod";

import { REQUEST_ITEM } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/request-item/_mutations/request-item.mutation.ts";
import { getClient } from "#lib/graphql/client.ts";
import { permissionActionClient } from "#lib/server-actions/action-client.ts";

const RequestMoviesInput = z.object({
  /** The movies' TMDB IDs. */
  movieIds: z.array(z.string()).min(1),
});

/**
 * Requests several movies at once, each as the Request button on its own page
 * would. Riven skips any that are already in the library.
 */
export const requestMovies = permissionActionClient
  .metadata({
    permissions: {
      item: ["request"],
    },
  })
  .inputSchema(RequestMoviesInput)
  .action(async ({ parsedInput: { movieIds }, ctx }) => {
    const client = getClient();

    await Promise.all(
      movieIds.map(async (tmdbId) =>
        client.mutate({
          mutation: REQUEST_ITEM,
          variables: {
            input: {
              tmdbId,
              type: "movie",
              requestedBy: ctx.auth.user.email,
            },
          },
        }),
      ),
    );
  });
