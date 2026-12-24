import { expect, it } from "vitest";

import { knownScores } from "./known-scores.ts";

const critics = {
  logo: "rottentomatoes_fresh.svg",
  score: "85%",
  url: "https://www.rottentomatoes.com/m/it_2017",
};
const audience = {
  logo: "rottentomatoes_audience_fresh.svg",
  score: "84%",
  url: "https://www.rottentomatoes.com/m/it_2017",
};

it("lists the critics' score, then the audience's", () => {
  expect([
    ...(knownScores({
      rottenTomatoesAudience: audience,
      rottenTomatoes: critics,
    }) ?? []),
  ]).toStrictEqual([
    ["Rotten Tomatoes critics", critics],
    ["Rotten Tomatoes audience", audience],
  ]);
});

it("lists only the scores an item has", () => {
  expect([
    ...(knownScores({
      rottenTomatoes: null,
      rottenTomatoesAudience: audience,
    }) ?? []),
  ]).toStrictEqual([["Rotten Tomatoes audience", audience]]);
  expect(knownScores({})).toBeNull();
  expect(knownScores(null)).toBeNull();
});
