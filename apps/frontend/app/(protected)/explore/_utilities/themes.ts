import { z } from "zod";

import { onlyFor } from "../../_utilities/title-types.ts";

import type { TmdbDiscoverFilters } from "#app/_types/__generated__/graphql.ts";
import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { TitleType } from "../../_utilities/title-types.ts";

/** TMDB's IDs of the genres used here. Shows have some of their own, for what's two genres among movies. */
const genres = {
  action: "28",
  adventure: "12",
  animation: "16",
  comedy: "35",
  crime: "80",
  documentary: "99",
  drama: "18",
  family: "10751",
  fantasy: "14",
  history: "36",
  horror: "27",
  mystery: "9648",
  romance: "10749",
  scienceFiction: "878",
  thriller: "53",
  war: "10752",
  western: "37",
  showActionAndAdventure: "10759",
  showSciFiAndFantasy: "10765",
  showWarAndPolitics: "10768",
} as const;

interface Theme {
  title: string;
  movie: TmdbDiscoverFilters;
  show?: TmdbDiscoverFilters;
  /** Only what came out this year, or up to this many years before it. */
  recentYears?: number;
}

/**
 * The themes the rows of picks on Explore go through, three a day, by their
 * name in the address. Those that follow each other are about different
 * things, so a day has some of everything.
 *
 * TMDB doesn't have a horror, thriller, romance or history genre for shows. The
 * minimum of votes keeps out what hardly anyone has seen. It's lower for shows,
 * as they get fewer.
 */
const themes = {
  "80s-horror": {
    title: "Horror from the 80s",
    movie: {
      genreIds: [genres.horror],
      yearFrom: 1980,
      yearTo: 1989,
      minVotes: 200,
    },
  },
  "hidden-gems": {
    title: "Hidden gems",
    movie: { minScore: 7.4, minVotes: 150, maxVotes: 1200 },
    show: { minScore: 8, minVotes: 50, maxVotes: 400 },
  },
  "best-of-the-2010s": {
    title: "Best of the 2010s",
    movie: { yearFrom: 2010, yearTo: 2019, minVotes: 4000, sort: "score" },
    show: { yearFrom: 2010, yearTo: 2019, minVotes: 800, sort: "score" },
  },
  mysteries: {
    title: "Mysteries to lose sleep over",
    movie: { genreIds: [genres.mystery], minScore: 6.8, minVotes: 800 },
    show: { genreIds: [genres.mystery], minScore: 7.3, minVotes: 200 },
  },
  "good-laughs": {
    title: "For a good laugh",
    movie: { genreIds: [genres.comedy], minScore: 7, minVotes: 2000 },
    show: { genreIds: [genres.comedy], minScore: 7.8, minVotes: 400 },
  },
  "90s-sci-fi": {
    title: "Sci-fi from the 90s",
    movie: {
      genreIds: [genres.scienceFiction],
      yearFrom: 1990,
      yearTo: 1999,
      minVotes: 300,
    },
    show: {
      genreIds: [genres.showSciFiAndFantasy],
      yearFrom: 1990,
      yearTo: 1999,
      minVotes: 60,
    },
  },
  "new-and-well-rated": {
    title: "New and well rated",
    recentYears: 1,
    movie: { minScore: 7, minVotes: 150, sort: "newest" },
    show: { minScore: 7.5, minVotes: 40, sort: "newest" },
  },
  "crime-stories": {
    title: "Crime stories",
    movie: { genreIds: [genres.crime], minScore: 7.2, minVotes: 1500 },
    show: { genreIds: [genres.crime], minScore: 7.8, minVotes: 200 },
  },
  anime: {
    title: "Anime to get lost in",
    movie: {
      genreIds: [genres.animation],
      language: "ja",
      minScore: 7.2,
      minVotes: 300,
    },
    show: {
      genreIds: [genres.animation],
      language: "ja",
      minScore: 8,
      minVotes: 300,
    },
  },
  "war-stories": {
    title: "War stories",
    movie: { genreIds: [genres.war], minScore: 7, minVotes: 800 },
    show: {
      genreIds: [genres.showWarAndPolitics],
      minScore: 7.5,
      minVotes: 80,
    },
  },
  "for-the-whole-family": {
    title: "For the whole family",
    movie: { genreIds: [genres.family], minScore: 7, minVotes: 2000 },
    show: { genreIds: [genres.family], minScore: 7.2, minVotes: 80 },
  },
  thrillers: {
    title: "On the edge of your seat",
    movie: { genreIds: [genres.thriller], minScore: 7.3, minVotes: 3000 },
  },
  westerns: {
    title: "Westerns",
    movie: { genreIds: [genres.western], minScore: 6.8, minVotes: 300 },
    show: { genreIds: [genres.western], minVotes: 40 },
  },
  "made-in-korea": {
    title: "Made in Korea",
    movie: { language: "ko", minScore: 7, minVotes: 200 },
    show: { language: "ko", minScore: 7.8, minVotes: 100 },
  },
  "best-of-the-90s": {
    title: "Best of the 90s",
    movie: { yearFrom: 1990, yearTo: 1999, minVotes: 3000, sort: "score" },
    show: { yearFrom: 1990, yearTo: 1999, minVotes: 200, sort: "score" },
  },
  "under-90-minutes": {
    title: "Under 90 minutes",
    // From an hour up, as TMDB counts shorts as movies too
    movie: { minRuntime: 60, maxRuntime: 89, minScore: 7, minVotes: 1500 },
  },
  "true-stories": {
    title: "True stories",
    movie: { genreIds: [genres.documentary], minScore: 7.4, minVotes: 200 },
    show: { genreIds: [genres.documentary], minScore: 7.8, minVotes: 60 },
  },
  "other-worlds": {
    title: "Other worlds",
    movie: { genreIds: [genres.fantasy], minScore: 7, minVotes: 3000 },
    show: {
      genreIds: [genres.showSciFiAndFantasy],
      minScore: 8,
      minVotes: 500,
    },
  },
  "80s-action": {
    title: "80s action",
    movie: {
      genreIds: [genres.action],
      yearFrom: 1980,
      yearTo: 1989,
      minVotes: 400,
    },
    show: {
      genreIds: [genres.showActionAndAdventure],
      yearFrom: 1980,
      yearTo: 1989,
      minVotes: 40,
    },
  },
  romance: {
    title: "Falling in love",
    movie: { genreIds: [genres.romance], minScore: 7.2, minVotes: 2000 },
  },
  dramas: {
    title: "Dramas that stay with you",
    movie: { genreIds: [genres.drama], minVotes: 3000, sort: "score" },
    show: { genreIds: [genres.drama], minVotes: 800, sort: "score" },
  },
  "horror-comedies": {
    title: "Horror with a laugh",
    movie: {
      genreIds: [genres.horror, genres.comedy],
      minScore: 6,
      minVotes: 300,
    },
  },
  "big-adventures": {
    title: "Big adventures",
    movie: { genreIds: [genres.adventure], minScore: 7.2, minVotes: 5000 },
    show: {
      genreIds: [genres.showActionAndAdventure],
      minScore: 8,
      minVotes: 800,
    },
  },
  "best-of-the-2000s": {
    title: "Best of the 2000s",
    movie: { yearFrom: 2000, yearTo: 2009, minVotes: 4000, sort: "score" },
    show: { yearFrom: 2000, yearTo: 2009, minVotes: 400, sort: "score" },
  },
  "recent-horror": {
    title: "Horror from the last few years",
    recentYears: 3,
    movie: { genreIds: [genres.horror], minScore: 6.2, minVotes: 200 },
  },
  animation: {
    title: "Animated favourites",
    movie: { genreIds: [genres.animation], minScore: 7.3, minVotes: 3000 },
    show: { genreIds: [genres.animation], minScore: 8, minVotes: 500 },
  },
  classics: {
    title: "Classics from before 1970",
    movie: { yearTo: 1969, minVotes: 800, sort: "score" },
  },
  "made-in-france": {
    title: "Made in France",
    movie: { language: "fr", minScore: 7.2, minVotes: 500 },
    show: { language: "fr", minScore: 7, minVotes: 40 },
  },
  history: {
    title: "Back in time",
    movie: { genreIds: [genres.history], minScore: 7.2, minVotes: 1000 },
  },
  "best-of-the-80s": {
    title: "Best of the 80s",
    movie: { yearFrom: 1980, yearTo: 1989, minVotes: 2000, sort: "score" },
    show: { yearFrom: 1980, yearTo: 1989, minVotes: 60, sort: "score" },
  },
} as const satisfies Record<string, Theme>;

type ThemeKey = keyof typeof themes;

export const ThemeName = z.enum(Object.keys(themes) as [ThemeKey]);

export type ThemeName = z.infer<typeof ThemeName>;

export const themeTitle = (name: ThemeName) => themes[name].title;

/**
 * What a theme asks TMDB for: movies, shows, or both. Nothing for shows when
 * it's all about movies.
 *
 * @param thisYear The year to count a theme's recent years back from
 */
export function themeLists(
  name: ThemeName,
  type: TitleType,
  thisYear: number,
): DiscoverLists {
  const { movie, show, recentYears }: Theme = themes[name];
  const recent =
    recentYears === undefined ? {} : { yearFrom: thisYear - recentYears };

  return onlyFor(type, {
    movie: { ...movie, ...recent },
    ...(show && { show: { ...show, ...recent } }),
  });
}

/** How many rows of picks there are at a time. */
const rowsPerSet = 3;

/**
 * The themes of a set of picks. Each set goes on where the one before it
 * stopped, and they start over once every theme has had its turn.
 *
 * @param set Which set, counting on from any number, like that of the day
 */
export function themesInSet(type: TitleType, set: number): ThemeName[] {
  const names = ThemeName.options.filter(
    (name) => Object.keys(themeLists(name, type, 0)).length > 0,
  );
  const start = set * rowsPerSet;

  return Array.from(
    { length: rowsPerSet },
    (_, row) => names[(start + row) % names.length],
  ).filter((name) => name !== undefined);
}
