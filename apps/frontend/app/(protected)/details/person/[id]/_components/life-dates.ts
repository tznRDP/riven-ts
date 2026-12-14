import { DateTime } from "luxon";

import { formatCalendarDate } from "#app/(protected)/details/media/[type]/[id]/_components/more-details.ts";

/** Whole years from one calendar day to another */
const yearsBetween = (from: DateTime, to: DateTime) =>
  Math.floor(to.diff(from, "years").years);

/** A date with an age after it, like `Born 11 Dec 1996 (age 30)`, when the age is known */
const withAge = (date: string, label: "age" | "aged", age: number | null) =>
  age === null ? date : `${date} (${label} ${age.toString()})`;

/**
 * When a person was born and died, as their page shows them: `Born 11 Dec
 * 1996 (age 30)`, or `Born 2 Jan 1930` and `Died 4 Jan 2020 (aged 90)`.
 *
 * @param birthday When they were born, as midnight UTC on that day
 * @param deathday When they died, as midnight UTC on that day
 * @param today Today, in the time zone whose date counts, like the server's
 */
export function lifeDates(
  birthday: string | null | undefined,
  deathday: string | null | undefined,
  today: DateTime,
) {
  const born = birthday ? DateTime.fromISO(birthday, { zone: "utc" }) : null;
  const died = deathday ? DateTime.fromISO(deathday, { zone: "utc" }) : null;
  // The dates are calendar days at midnight UTC, so today is too
  const todayAsDay = DateTime.utc(today.year, today.month, today.day);
  const age = born && !died ? yearsBetween(born, todayAsDay) : null;
  const ageAtDeath = born && died ? yearsBetween(born, died) : null;

  return {
    born:
      birthday && withAge(`Born ${formatCalendarDate(birthday)}`, "age", age),
    died:
      deathday &&
      withAge(`Died ${formatCalendarDate(deathday)}`, "aged", ageAtDeath),
  };
}
