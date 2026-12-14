import { formatImageUrl } from "./format-image-url.ts";
import { isTalkOrNewsShow } from "./group-person-credits.ts";
import { parseTmdbCalendarDate } from "./parse-tmdb-date.ts";
import { movieListItemToTmdbMovie } from "./to-tmdb-movie.ts";
import { showListItemsToTmdbShows } from "./to-tmdb-show.ts";

import type { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import type { TmdbPersonCredit } from "../schema/types/tmdb-person-credit.type.ts";
import type { TmdbPerson } from "../schema/types/tmdb-person.type.ts";
import type {
  CreditedItem,
  PersonDetails,
} from "../schemas/person-details.schema.ts";
import type { GroupedCredit } from "./group-person-credits.ts";

/** TMDB gives an empty string for a detail it doesn't have */
const orNull = (value: string | null | undefined) =>
  value === "" ? null : (value ?? null);

/** The backdrop of the credit with the most votes, leaving out talk and news shows */
function bestKnownBackdrop({ combined_credits: credits }: PersonDetails) {
  const [bestKnown] = [...credits.cast, ...credits.crew]
    .filter((credit) => credit.backdrop_path && !isTalkOrNewsShow(credit))
    .toSorted((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0));

  return formatImageUrl(bestKnown?.backdrop_path, "backdrop");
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
}: PersonDetails) {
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
    profileUrl: formatImageUrl(details.profile_path, "profile", "w632"),
    backdropUrl: bestKnownBackdrop(details),
    knownForDepartment: orNull(details.known_for_department),
    profession: professionOf(details),
    imdbId: orNull(details.imdb_id),
    details,
  };
}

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
