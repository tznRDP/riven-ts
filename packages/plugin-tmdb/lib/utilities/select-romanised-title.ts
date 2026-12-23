import type { MovieAlternativeTitles200Schema } from "../__generated__/zod/movieAlternativeTitlesSchema.ts";
import type { TmdbIndexerData } from "../schema/types/tmdb-indexer-data.type.ts";

/**
 * Another title TMDB has for a movie or show, with the country it's used in,
 * and what its contributors say it is, like "working title".
 */
export type TmdbAlternativeTitle = NonNullable<
  MovieAlternativeTitles200Schema["titles"]
>[number];

const latinLettersPattern =
  /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]*$/u;

/**
 * What a title in Latin letters is said to be, like "romaji", "Revised
 * romanization" or "Latin translation"
 */
const romanisationPattern = /r[oō]man?ji|romani[sz]|translit|pinyin|latin/iu;

export const isInLatinLetters = (title: string) =>
  latinLettersPattern.test(title);

/**
 * Picks an item's original title in Latin letters, like Gisaengchung for
 * 기생충, from its alternative titles.
 *
 * TMDB only has original titles in their own letters. Its contributors add
 * the one in Latin letters to the country the item is from, some without
 * saying what it is. English titles from that country's posters are there
 * too, so titles said to be anything else are left out.
 *
 * @see {@link https://www.themoviedb.org/bible/movie/59f3b16d9251414f20000002}
 */
export function selectRomanisedTitle(
  alternativeTitles: TmdbAlternativeTitle[],
  {
    title: mainTitle,
    language,
    originCountry,
  }: Pick<TmdbIndexerData, "title" | "language" | "originCountry">,
) {
  const countries = originCountry ?? [];
  const languageCountry = language
    ? new Intl.Locale(language).maximize().region
    : undefined;

  // The other countries a movie is from can have titles of their own, like France's for a Japanese one
  const homeCountries =
    languageCountry && countries.includes(languageCountry)
      ? [languageCountry]
      : countries;

  const isMainTitle = (title: string) =>
    title.toLowerCase() === mainTitle.toLowerCase();

  const candidates = alternativeTitles.flatMap(
    ({ iso_3166_1: country = "", title = "", type = "" }) =>
      title && homeCountries.includes(country) && isInLatinLetters(title)
        ? [{ title, type }]
        : [],
  );

  const romanised =
    candidates.find(({ type }) => romanisationPattern.test(type)) ??
    candidates.find(({ title, type }) => !type && !isMainTitle(title));

  return romanised && !isMainTitle(romanised.title) ? romanised.title : null;
}
