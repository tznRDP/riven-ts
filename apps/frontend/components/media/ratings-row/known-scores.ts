import type { IndexerData } from "#app/_types/__generated__/graphql.ts";

/**
 * The scores shown for an item, by whose they are: the critics' and the
 * audience's on Rotten Tomatoes. `null` when it has neither.
 */
export function knownScores(ratings: IndexerData["ratings"]) {
  const scores = new Map(
    (
      [
        ["Rotten Tomatoes critics", ratings?.rottenTomatoes],
        ["Rotten Tomatoes audience", ratings?.rottenTomatoesAudience],
      ] as const
    ).flatMap(([source, rating]) =>
      rating ? [[source, rating] as const] : [],
    ),
  );

  return scores.size > 0 ? scores : null;
}
