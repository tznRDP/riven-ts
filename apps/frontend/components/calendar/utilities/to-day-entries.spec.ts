import { expect, it } from "vitest";

import { toDayEntries } from "./to-day-entries.ts";

import type { MediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { EntertainmentItemData } from "#components/calendar/types.d.ts";

const everything: Record<MediaItemType, boolean> = {
  movie: true,
  show: true,
  season: true,
  episode: true,
};

const common = {
  primaryExternalId: "456245",
  releaseDate: "2026-12-25",
  state: "unreleased",
} as const satisfies Partial<EntertainmentItemData>;

const show = {
  ...common,
  id: "show",
  type: "show",
  fullTitle: "Vinterhamn",
} as const satisfies EntertainmentItemData;

const season = {
  ...common,
  id: "season",
  type: "season",
  fullTitle: "Vinterhamn - S01",
  number: 1,
} as const satisfies EntertainmentItemData;

const toEpisode = (number: number, options?: Partial<EntertainmentItemData>) =>
  ({
    ...common,
    id: `episode-${number.toString()}`,
    fullTitle: `Vinterhamn - S01E0${number.toString()}`,
    ...options,
    type: "episode",
    seasonNumber: 1,
    number,
  }) as const satisfies EntertainmentItemData;

const premiere = [show, season, toEpisode(1), toEpisode(2)];

const idsOf = (items: EntertainmentItemData[]) => items.map(({ id }) => id);

it("has one entry for a new show, its first season and its first episodes", () => {
  expect(toDayEntries(premiere, everything)).toStrictEqual([show]);
});

it("has one entry for a new season and its episodes", () => {
  expect(
    toDayEntries([season, toEpisode(1), toEpisode(2)], everything),
  ).toStrictEqual([season]);
});

it("has an entry for each special, rather than for the season they're in", () => {
  const specials = { ...season, id: "specials", number: 0 };
  const special = { ...toEpisode(1), id: "special", seasonNumber: 0 };

  expect(toDayEntries([specials, special], everything)).toStrictEqual([
    special,
  ]);
  expect(
    toDayEntries([specials, special], { ...everything, episode: false }),
  ).toStrictEqual([specials]);
  expect(toDayEntries([show, specials, special], everything)).toStrictEqual([
    show,
  ]);
});

it("shows what's left when shows or seasons are filtered out", () => {
  expect(
    idsOf(toDayEntries(premiere, { ...everything, show: false })),
  ).toStrictEqual(["season"]);
  expect(
    idsOf(
      toDayEntries(premiere, { ...everything, show: false, season: false }),
    ),
  ).toStrictEqual(["episode-1", "episode-2"]);
  expect(
    toDayEntries(premiere, {
      movie: true,
      show: false,
      season: false,
      episode: false,
    }),
  ).toStrictEqual([]);
});

it("keeps everything that isn't part of something else that day", () => {
  const others = [
    // A movie on TMDB can have the same number as a show on TVDB
    { ...common, id: "movie", type: "movie", fullTitle: "The Keeper" },
    { ...season, id: "other-show", primaryExternalId: "371028" },
    { ...toEpisode(5), id: "other-season", seasonNumber: 2 },
  ] as const satisfies EntertainmentItemData[];

  expect(toDayEntries([season, ...others], everything)).toStrictEqual([
    season,
    ...others,
  ]);
  expect(idsOf(toDayEntries([show, others[0]], everything))).toStrictEqual([
    "show",
    "movie",
  ]);
});

it("is completed once that day's episodes are, even if there's more to come", () => {
  const first = toEpisode(1, { state: "completed" });

  expect(toDayEntries([show, season, first], everything)).toStrictEqual([
    { ...show, state: "completed" },
  ]);
  // Whichever types are shown
  expect(
    toDayEntries([show, season, first], {
      ...everything,
      show: false,
      episode: false,
    }),
  ).toStrictEqual([{ ...season, state: "completed" }]);
  expect(
    toDayEntries([show, season, first, toEpisode(2)], everything),
  ).toStrictEqual([show]);
});
