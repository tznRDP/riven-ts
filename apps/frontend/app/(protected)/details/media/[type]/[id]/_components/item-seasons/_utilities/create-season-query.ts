import { GET_SEASON } from "../_queries/get-season.query.ts";

/** Asks for one of a show's seasons, by the show's TVDB ID. */
export const createSeasonQuery = (showId: string, number: number) =>
  ({
    query: GET_SEASON,
    variables: { id: showId, tvdbId: showId, number },
    // Riven answers with errors too for a season that isn't in the library,
    // and for the releases when it isn't an admin who asks
    errorPolicy: "all",
  }) as const;
