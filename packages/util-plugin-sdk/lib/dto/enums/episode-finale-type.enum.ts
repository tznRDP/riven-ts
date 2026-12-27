import z from "zod";

/** What an episode is the last one of. */
export const EpisodeFinaleType = z.enum(["season", "series"]);

export type EpisodeFinaleType = z.infer<typeof EpisodeFinaleType>;
