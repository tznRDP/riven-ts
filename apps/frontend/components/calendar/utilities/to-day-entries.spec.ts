import { expect, it } from "vitest";

import { toDayEntries } from "./to-day-entries.ts";

import type {
  CalendarItemType,
  EntertainmentItemData,
} from "#components/calendar/types.d.ts";

const everything: Record<CalendarItemType, boolean> = {
  movie: true,
  show: true,
  season: true,
  episode: true,
  special: true,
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
  title: "Vinterhamn",
  posterPath: "https://artworks.thetvdb.com/vinterhamn.jpg",
} as const satisfies EntertainmentItemData;

const season = {
  ...common,
  id: "season",
  type: "season",
  title: "Season 01",
  show,
  number: 1,
  totalEpisodes: 8,
} as const satisfies EntertainmentItemData;

const movie = {
  ...common,
  id: "movie",
  type: "movie",
  title: "The Keeper",
  genres: ["Thriller", "Drama"],
  posterPath: "https://image.tmdb.org/the-keeper.jpg",
} as const satisfies EntertainmentItemData;

type EpisodeData = Extract<EntertainmentItemData, { type: "episode" }>;

const toEpisode = (number: number, options?: Partial<EpisodeData>) =>
  ({
    ...common,
    id: `episode-${number.toString()}`,
    type: "episode",
    title: `Title ${number.toString()}`,
    show,
    seasonNumber: 1,
    number,
    finaleType: null,
    ...options,
  }) as const satisfies EntertainmentItemData;

const premiere = [show, season, toEpisode(1), toEpisode(2)];
const wholeSeason = [1, 2, 3, 4, 5, 6, 7, 8];

const idsOf = (items: { id: string }[]) => items.map(({ id }) => id);

/** What the day's first entry shows. */
function read(...items: EntertainmentItemData[]) {
  const [entry] = toDayEntries(items, everything);

  return [entry?.name, entry?.code, entry?.details];
}

it("has one entry for a new show, its first season and its first episodes", () => {
  expect(idsOf(toDayEntries(premiere, everything))).toStrictEqual(["show"]);
});

it("has one entry for a new season and its episodes", () => {
  expect(
    idsOf(toDayEntries([season, toEpisode(1), toEpisode(2)], everything)),
  ).toStrictEqual(["season"]);
});

it.for([
  { type: "show", items: [show, season] },
  { type: "season", items: [season] },
])("says what comes out of a new $type that day", ({ items }) => {
  // The first episode
  expect(read(...items, toEpisode(1))).toStrictEqual([
    "Vinterhamn",
    "S01E01",
    "Series premiere · Title 1",
  ]);
  // A few of them, in any order
  expect(
    read(...items, toEpisode(2), toEpisode(1), toEpisode(3)),
  ).toStrictEqual(["Vinterhamn", "S01E01-E03", "Series premiere · 3 episodes"]);
  expect(read(...items, toEpisode(1), toEpisode(3))).toStrictEqual([
    "Vinterhamn",
    "S01E01, E03",
    "Series premiere · 2 episodes",
  ]);
  // The whole season
  expect(
    read(...items, ...wholeSeason.map((number) => toEpisode(number))),
  ).toStrictEqual(["Vinterhamn", "S01", "Series premiere · Full season"]);
  // Nothing that's known yet
  expect(read(...items)).toStrictEqual([
    "Vinterhamn",
    "S01",
    "Series premiere",
  ]);
});

it("only says that a show comes out while its first season isn't known", () => {
  expect(read(show)).toStrictEqual([
    "Vinterhamn",
    undefined,
    "Series premiere",
  ]);
});

it("names the first episode while that's the only one known", () => {
  expect(read({ ...season, totalEpisodes: 1 }, toEpisode(1))).toStrictEqual([
    "Vinterhamn",
    "S01E01",
    "Series premiere · Title 1",
  ]);
});

it("tells a later season's premiere and finale from those of the series", () => {
  const second = { ...season, number: 2 };
  const toSecond = (number: number, options?: Partial<EpisodeData>) =>
    toEpisode(number, { ...options, seasonNumber: 2 });
  const detailsOf = (...items: EntertainmentItemData[]) => read(...items)[2];

  expect(detailsOf(second, toSecond(1))).toBe("Season premiere · Title 1");
  expect(detailsOf(second, toSecond(1), toSecond(2))).toBe(
    "Season premiere · 2 episodes",
  );
  expect(detailsOf(toSecond(7))).toBe("Title 7");
  expect(detailsOf(toSecond(8, { finaleType: "season" }))).toBe(
    "Season finale · Title 8",
  );
  expect(detailsOf(toSecond(8, { finaleType: "series" }))).toBe(
    "Series finale · Title 8",
  );
});

it("leaves out the premiere and finale of a season that comes out at once", () => {
  const detailsWith = (finaleType: "season" | "series") => {
    const episodes = wholeSeason.map((number) =>
      toEpisode(number, {
        seasonNumber: 2,
        finaleType: number === 8 ? finaleType : null,
      }),
    );

    return read({ ...season, number: 2 }, ...episodes)[2];
  };

  expect(detailsWith("season")).toBe("Full season");
  expect(detailsWith("series")).toBe("Series finale · Full season");
});

it("calls specials by that rather than by a number", () => {
  expect(read(toEpisode(3, { seasonNumber: 0 }))).toStrictEqual([
    "Vinterhamn",
    "Special",
    "Title 3",
  ]);
  expect(read({ ...season, number: 0 })).toStrictEqual([
    "Vinterhamn",
    "Specials",
    undefined,
  ]);
});

it("shows a movie with its genres", () => {
  expect(read(movie)).toStrictEqual([
    "The Keeper",
    undefined,
    "Thriller, Drama",
  ]);
  expect(read({ ...movie, genres: null })[2]).toBeNull();
});

it("shows seasons and episodes with their show's poster", () => {
  const posterOf = (item: EntertainmentItemData) =>
    toDayEntries([item], everything)[0]?.posterPath;

  expect(posterOf(movie)).toBe(movie.posterPath);
  expect(posterOf(show)).toBe(show.posterPath);
  expect(posterOf(season)).toBe(show.posterPath);
  expect(posterOf(toEpisode(1))).toBe(show.posterPath);
});

it("has an entry for each special, rather than for the season they're in", () => {
  const specials = { ...season, id: "specials", number: 0 };
  const special = toEpisode(1, { id: "special", seasonNumber: 0 });

  expect(
    toDayEntries([specials, special], { ...everything, episode: false }),
  ).toMatchObject([{ id: "special", displayType: "special" }]);
  expect(
    toDayEntries([specials, special], { ...everything, special: false }),
  ).toStrictEqual([]);
  expect(
    idsOf(toDayEntries([show, specials, special], everything)),
  ).toStrictEqual(["show"]);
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
      special: true,
    }),
  ).toStrictEqual([]);
});

it("keeps everything that isn't part of something else that day", () => {
  const others = [
    // A movie on TMDB can have the same number as a show on TVDB
    movie,
    { ...season, id: "other-show", primaryExternalId: "371028" },
    toEpisode(5, { id: "other-season", seasonNumber: 2 }),
  ];

  expect(idsOf(toDayEntries([season, ...others], everything))).toStrictEqual([
    "season",
    "movie",
    "other-show",
    "other-season",
  ]);
  expect(idsOf(toDayEntries([show, movie], everything))).toStrictEqual([
    "show",
    "movie",
  ]);
});

it("is completed once that day's episodes are, even if there's more to come", () => {
  const first = toEpisode(1, { state: "completed" });

  expect(toDayEntries([show, season, first], everything)).toMatchObject([
    { id: "show", state: "completed" },
  ]);
  // Whichever types are shown
  expect(
    toDayEntries([show, season, first], {
      ...everything,
      show: false,
      episode: false,
    }),
  ).toMatchObject([{ id: "season", state: "completed" }]);
  expect(
    toDayEntries([show, season, first, toEpisode(2)], everything),
  ).toMatchObject([{ id: "show", state: "unreleased" }]);
});
