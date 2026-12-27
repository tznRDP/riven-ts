import { expect, it } from "vitest";

import { mixSearchResults } from "./mix-search-results.ts";

import type { ExploreItem } from "./explore-items.ts";

const item = (type: ExploreItem["type"], title: string): ExploreItem => ({
  id: title,
  type,
  title,
  posterUrl: null,
});

const mix = (results: Partial<Parameters<typeof mixSearchResults>[0]>) =>
  mixSearchResults({
    query: "fox",
    titles: [],
    people: [],
    studios: [],
    ...results,
  }).map(({ title }) => title);

it("puts people back where TMDB had them", () => {
  expect(
    mix({
      titles: [
        item("movie", "Fantastic Mr. Fox"),
        item("movie", "The Fox and the Hound"),
        item("show", "Fox Spirit Matchmaker"),
      ],
      people: [
        { position: 1, item: item("person", "Megan Fox") },
        { position: 2, item: item("person", "Michael J. Fox") },
        { position: 5, item: item("person", "Jamie Foxx") },
      ],
    }),
  ).toStrictEqual([
    "Fantastic Mr. Fox",
    "Megan Fox",
    "Michael J. Fox",
    "The Fox and the Hound",
    "Fox Spirit Matchmaker",
    "Jamie Foxx",
  ]);
});

it("puts studios last, but one called what was typed right after the titles with that name", () => {
  expect(
    mix({
      query: "bones",
      titles: [item("show", "Bones"), item("movie", "Bones and All")],
      studios: [item("company", "Bones Factory"), item("company", "BONES")],
    }),
  ).toStrictEqual(["Bones", "BONES", "Bones and All", "Bones Factory"]);
});

it("starts with the studio when nothing else has its name", () => {
  expect(
    mix({
      query: "a24",
      titles: [item("movie", "A24 Horror Stories")],
      studios: [item("company", "A24")],
    }),
  ).toStrictEqual(["A24", "A24 Horror Stories"]);
});

it("has only studios when that's all there is", () => {
  expect(mix({ studios: [item("company", "Fox Hollow")] })).toStrictEqual([
    "Fox Hollow",
  ]);
});
