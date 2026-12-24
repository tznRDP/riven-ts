import z from "zod";

/**
 * Seerr's answer to `/movie/{id}/ratings` and `/tv/{id}/ratings`: what a title
 * has on Rotten Tomatoes. A score that isn't known is left out, but still has a
 * rating (`Rotten` or `Spilled`).
 *
 * This isn't the generated schema, which has no audience score for shows even
 * though Seerr gives one.
 */
export const RottenTomatoesScores = z.object({
  url: z.string(),
  criticsScore: z.number().nullish(),
  criticsRating: z.enum(["Certified Fresh", "Fresh", "Rotten"]).nullish(),
  audienceScore: z.number().nullish(),
  audienceRating: z.enum(["Upright", "Spilled"]).nullish(),
});

export type RottenTomatoesScores = z.infer<typeof RottenTomatoesScores>;
