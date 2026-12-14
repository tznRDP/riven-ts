import type { CreditedItem } from "../schemas/person-details.schema.ts";

/** TMDB's genres for talk and news shows, which people appear in as themselves */
const talkAndNewsGenres = new Set([10_763, 10_767]);

/** Whether a credit is for a talk or news show, which a person's credits leave out */
export const isTalkOrNewsShow = (credit: CreditedItem) =>
  credit.media_type === "tv" &&
  (credit.genre_ids?.some((id) => talkAndNewsGenres.has(id)) ?? false);

/** How many credits a page of a person's credits holds */
export const personCreditsPageSize = 20;

/** A movie or show in a person's credits, with every role they had in it */
export interface GroupedCredit<T extends CreditedItem> {
  credit: T;
  /** The characters they played, or the jobs they did, each once */
  roles: string[];
}

/** When it came out: a movie's release date, or a show's first air date */
const dateOf = (credit: CreditedItem) => {
  const date =
    credit.media_type === "movie" ? credit.release_date : credit.first_air_date;

  // TMDB gives an empty date for one it doesn't have yet
  return date === "" ? null : (date ?? null);
};

/**
 * A person's credits in one role, once per movie or show with every role
 * they had in it, leaving out talk and news shows. Undated ones come first,
 * as they're still to come, then the newest.
 *
 * @param credits The person's credits in one role, as TMDB lists them
 * @param roleOf The character or job of one credit
 */
export function groupPersonCredits<T extends CreditedItem>(
  credits: T[],
  roleOf: (credit: T) => string | null | undefined,
): GroupedCredit<T>[] {
  const grouped = new Map<string, GroupedCredit<T>>();

  for (const credit of credits) {
    if (isTalkOrNewsShow(credit)) {
      continue;
    }

    const key = `${credit.media_type}:${credit.id.toString()}`;
    const entry = grouped.get(key) ?? { credit, roles: [] };
    const role = roleOf(credit)?.trim();

    if (role && !entry.roles.includes(role)) {
      entry.roles.push(role);
    }

    grouped.set(key, entry);
  }

  return [...grouped.values()].toSorted((a, b) => {
    const dateA = dateOf(a.credit);
    const dateB = dateOf(b.credit);

    if (dateA === null || dateB === null) {
      return Number(dateA !== null) - Number(dateB !== null);
    }

    return dateB.localeCompare(dateA);
  });
}
