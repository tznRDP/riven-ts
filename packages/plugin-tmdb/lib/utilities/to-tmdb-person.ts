import { formatImageUrl } from "./format-image-url.ts";
import { isTalkOrNewsShow } from "./group-person-credits.ts";
import { parseTmdbCalendarDate } from "./parse-tmdb-date.ts";
import { movieListItemToTmdbMovie } from "./to-tmdb-movie.ts";
import { showListItemsToTmdbShows } from "./to-tmdb-show.ts";

import type { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import type { TmdbPersonCredit } from "../schema/types/tmdb-person-credit.type.ts";
import type { TmdbPersonSummary } from "../schema/types/tmdb-person-summary.type.ts";
import type { TmdbPerson } from "../schema/types/tmdb-person.type.ts";
import type {
  CreditedItem,
  PersonDetails,
} from "../schemas/person-details.schema.ts";
import type { PersonListItem } from "../schemas/person-list-item.schema.ts";
import type { GroupedCredit } from "./group-person-credits.ts";

/** TMDB gives an empty string for a detail it doesn't have */
const orNull = (value: string | null | undefined) =>
  value === "" ? null : (value ?? null);

/** How many backdrops the banner goes through, from what someone is best known for */
const bannerBackdropCount = 5;

/** On a show, fewer episodes than this is a guest spot */
const guestSpotEpisodes = 3;

/** How many names at the top of a movie's cast are its leads. Parts billed below them are small ones. */
const leadBilling = 6;

/** A part as themselves, like Self, Herself or Himself - Guest */
const asThemselves = /^(?:self|himself|herself|themselves|themself)\b/iu;

/** Whether a credit is a guest spot on a show: only an episode or two */
const isGuestSpot = (credit: CreditedItem) =>
  credit.media_type === "tv" &&
  (credit.episode_count ?? guestSpotEpisodes) < guestSpotEpisodes;

/**
 * The backdrops of what someone is best known for, best first: the credits
 * with the most votes in the department they're known for, leaving out talk
 * and news shows, appearances as themselves, guest spots and small parts in
 * movies. Someone with none of those gets the backdrop of their credit with
 * the most votes, so they still have a banner.
 */
function bestKnownBackdrops({
  combined_credits: credits,
  known_for_department: knownForDepartment,
}: PersonDetails) {
  const department = orNull(knownForDepartment);
  const credited = [
    ...credits.cast.map((credit) => ({
      credit,
      isKnownFor:
        (department === null || department === "Acting") &&
        !asThemselves.test(credit.character ?? "") &&
        !(
          credit.media_type === "movie" && (credit.order ?? 0) >= leadBilling
        ) &&
        !isGuestSpot(credit),
    })),
    ...credits.crew.map((credit) => ({
      credit,
      isKnownFor:
        (department === null || credit.department === department) &&
        !isGuestSpot(credit),
    })),
  ].filter(({ credit }) => credit.backdrop_path && !isTalkOrNewsShow(credit));
  const knownFor = credited.filter(({ isKnownFor }) => isKnownFor);
  const [candidates, count] =
    knownFor.length > 0 ? [knownFor, bannerBackdropCount] : [credited, 1];
  // A movie or show they had several parts in has the same backdrop for each
  const backdrops = new Set(
    candidates
      .toSorted(
        (a, b) => (b.credit.vote_count ?? 0) - (a.credit.vote_count ?? 0),
      )
      .map(({ credit }) => credit.backdrop_path),
  );

  return [...backdrops]
    .slice(0, count)
    .flatMap((path) => formatImageUrl(path, "backdrop") ?? []);
}

/** What someone is called in each of TMDB's departments that has one word for it, apart from Acting */
const professions = new Map([
  ["Directing", "Director"],
  ["Writing", "Writer"],
  ["Production", "Producer"],
  ["Editing", "Editor"],
  ["Creator", "Creator"],
]);

/** TMDB's gender for women */
const female = 1;

/**
 * What someone is best known as, from the department they're best known
 * for: Actress or Actor, Director, Writer... A department without one word,
 * like Sound, keeps its name.
 */
function professionOf({
  known_for_department: department,
  gender,
}: Pick<PersonListItem, "known_for_department" | "gender">) {
  const known = orNull(department);

  if (known === "Acting") {
    return gender === female ? "Actress" : "Actor";
  }

  return known && (professions.get(known) ?? known);
}

export function toTmdbPerson(details: PersonDetails): TmdbPerson {
  return {
    id: details.id.toString(),
    name: details.name,
    biography: orNull(details.biography?.trim()),
    birthday: parseTmdbCalendarDate(details.birthday),
    deathday: parseTmdbCalendarDate(details.deathday),
    placeOfBirth: orNull(details.place_of_birth),
    profileUrl: formatImageUrl(details.profile_path, "profile", "h632"),
    backdropUrls: bestKnownBackdrops(details),
    knownForDepartment: orNull(details.known_for_department),
    profession: professionOf(details),
    imdbId: orNull(details.imdb_id),
    details,
  };
}

/** Maps the people in a list from TMDB, leaving out those from adult films. */
export const toTmdbPersonSummaries = (
  people: PersonListItem[],
): TmdbPersonSummary[] =>
  people
    .filter(({ adult }) => !adult)
    .map((person) => ({
      id: person.id.toString(),
      name: person.name,
      profileUrl: formatImageUrl(person.profile_path, "profile", "h632"),
      profession: professionOf(person),
    }));

/**
 * Maps a page of a person's credits to the movies and shows they're for,
 * resolving each show's TVDB ID as other lists of shows do. Shows without one
 * are kept, but aren't requestable.
 */
export async function creditsToTmdbItems(
  api: TmdbAPI,
  credits: GroupedCredit<CreditedItem>[],
): Promise<TmdbPersonCredit[]> {
  const shows = await showListItemsToTmdbShows(
    api,
    credits.flatMap(({ credit }) =>
      credit.media_type === "tv"
        ? [
            {
              id: credit.id,
              name: credit.name ?? "",
              overview: credit.overview ?? "",
              backdrop_path: credit.backdrop_path ?? null,
              poster_path: credit.poster_path ?? null,
              original_language: credit.original_language ?? "",
              genre_ids: credit.genre_ids ?? [],
              first_air_date: credit.first_air_date ?? null,
            },
          ]
        : [],
    ),
  );
  const showsByTmdbId = new Map(shows.map((show) => [show.tmdbId, show]));

  return credits.flatMap(({ credit, roles }) => {
    const item =
      credit.media_type === "movie"
        ? movieListItemToTmdbMovie({
            id: credit.id,
            title: credit.title ?? "",
            overview: credit.overview ?? "",
            backdrop_path: credit.backdrop_path ?? null,
            poster_path: credit.poster_path ?? null,
            original_language: credit.original_language ?? "",
            genre_ids: credit.genre_ids ?? [],
            release_date: credit.release_date ?? "",
          })
        : showsByTmdbId.get(credit.id.toString());

    return item ? [{ item, roles }] : [];
  });
}
