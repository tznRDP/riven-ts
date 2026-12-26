import { resolveLocale } from "#lib/utils/resolve-locale.ts";

import { GET_GUEST_STARS } from "../../_queries/get-guest-stars.query.ts";

import type { GetGuestStarsQueryVariables } from "../../_queries/get-guest-stars.query.typegen.ts";

export type EpisodeLookup = Omit<GetGuestStarsQueryVariables, "language">;

/** Asks for an episode's guest stars. Only for the browser, as that knows the viewer's language. */
export const createGuestStarsQuery = (episode: EpisodeLookup) =>
  ({
    query: GET_GUEST_STARS,
    variables: { ...episode, language: resolveLocale(navigator.language) },
    // An episode can do without them, so it doesn't matter why they're missing
    errorPolicy: "all",
  }) as const;
