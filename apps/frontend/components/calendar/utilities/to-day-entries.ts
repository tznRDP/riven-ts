import type {
  CalendarEntry,
  CalendarItemType,
  EntertainmentItemData,
} from "#components/calendar/types.d.ts";

type SeasonData = Extract<EntertainmentItemData, { type: "season" }>;

type EpisodeData = Extract<EntertainmentItemData, { type: "episode" }>;

/** Specials are the episodes of season 0. */
function getDisplayType(item: EntertainmentItemData): CalendarItemType {
  const isSpecial =
    (item.type === "episode" && item.seasonNumber === 0) ||
    (item.type === "season" && item.number === 0);

  return isSpecial ? "special" : item.type;
}

/** Whether an episode is one of an item's: of a show, or of one of its seasons. */
const isEpisodeOf = (
  episode: EntertainmentItemData,
  item: EntertainmentItemData,
): episode is EpisodeData =>
  episode.type === "episode" &&
  episode.primaryExternalId === item.primaryExternalId &&
  (item.type === "show" ||
    (item.type === "season" && item.number === episode.seasonNumber));

/** Whether the entry for one item goes without saying next to that for another. */
function isCoveredBy(
  item: EntertainmentItemData,
  other: EntertainmentItemData,
) {
  if (item.primaryExternalId !== other.primaryExternalId) {
    return false;
  }

  if (item.type === "season") {
    return (
      other.type === "show" ||
      // Specials come out one at a time, so theirs isn't a new season
      (getDisplayType(item) === "special" && isEpisodeOf(other, item))
    );
  }

  return isEpisodeOf(item, other) && getDisplayType(other) !== "special";
}

const toTwoDigits = (number: number) => number.toString().padStart(2, "0");

/** An episode's part of a code, like `E03` in `S01E03`. */
const toEpisodeCode = ({ number }: EpisodeData) => `E${toTwoDigits(number)}`;

const joinDetails = (...details: (string | false | null)[]) =>
  details.filter(Boolean).join(" · ");

const toPremiere = (seasonNumber: number) =>
  seasonNumber === 1 ? "Series premiere" : "Season premiere";

/** Whether an episode is the first or last one of its season, or of all of them. */
function getMilestone({ number, seasonNumber, finaleType }: EpisodeData) {
  if (number === 1) {
    return toPremiere(seasonNumber);
  }

  if (finaleType) {
    return finaleType === "series" ? "Series finale" : "Season finale";
  }

  return null;
}

/** Which episode it is, or that it's a special, and what it's called. */
function describeEpisode(episode: EpisodeData) {
  if (getDisplayType(episode) === "special") {
    return { code: "Special", details: episode.title };
  }

  return {
    code: `S${toTwoDigits(episode.seasonNumber)}${toEpisodeCode(episode)}`,
    details: joinDetails(getMilestone(episode), episode.title),
  };
}

/** Which of a new season's episodes come out: all, a few, or just the first one. */
function describeSeason(season: SeasonData, items: EntertainmentItemData[]) {
  if (getDisplayType(season) === "special") {
    return { code: "Specials" };
  }

  const code = `S${toTwoDigits(season.number)}`;
  const episodes = items
    .filter((episode) => isEpisodeOf(episode, season))
    .toSorted((a, b) => a.number - b.number);
  const [first, ...others] = episodes;
  const last = others.at(-1);

  if (!first) {
    return { code, details: toPremiere(season.number) };
  }

  // Of a season that's far off, the first episode can be the only one that's known
  if (!last) {
    return describeEpisode(first);
  }

  if (episodes.length === season.totalEpisodes) {
    const isFirstSeason = season.number === 1;

    return {
      code,
      details: joinDetails(
        // The season's own premiere and finale go without saying
        isFirstSeason && "Series premiere",
        !isFirstSeason && last.finaleType === "series" && "Series finale",
        "Full season",
      ),
    };
  }

  const isRange = last.number - first.number === others.length;

  return {
    code: `${code}${
      isRange
        ? `${toEpisodeCode(first)}-${toEpisodeCode(last)}`
        : episodes.map(toEpisodeCode).join(", ")
    }`,
    details: joinDetails(
      getMilestone(first),
      `${episodes.length.toString()} episodes`,
    ),
  };
}

/** What an entry shows: the movie or show, and what comes out of it that day. */
function describe(item: EntertainmentItemData, items: EntertainmentItemData[]) {
  switch (item.type) {
    case "movie": {
      return { name: item.title, details: item.genres?.join(", ") ?? null };
    }
    case "show": {
      // A new show comes with its first season, which says more than its name does
      const season = items.find(
        (other) =>
          other.type === "season" &&
          other.number === 1 &&
          other.primaryExternalId === item.primaryExternalId,
      );

      return {
        name: item.title,
        ...(season?.type === "season"
          ? describeSeason(season, items)
          : { details: toPremiere(1) }),
      };
    }
    case "season": {
      return { name: item.show.title, ...describeSeason(item, items) };
    }
    case "episode": {
      return { name: item.show.title, ...describeEpisode(item) };
    }
  }
}

/**
 * The entries for what comes out on a day. A new show comes with its first
 * season and that season's first episodes, which would all say the same, so
 * there's one entry for them: the show's. A new season has one for its episodes
 * as well. Each says what comes out of it. With shows or seasons filtered out,
 * it's what's left of them that shows.
 *
 * @param items Everything that comes out that day
 * @param filters Which types of item to show
 */
export function toDayEntries(
  items: EntertainmentItemData[],
  filters: Record<CalendarItemType, boolean>,
) {
  const shown = items.filter((item) => filters[getDisplayType(item)]);
  const entries: CalendarEntry[] = [];

  for (const item of shown) {
    if (shown.some((other) => isCoveredBy(item, other))) {
      continue;
    }

    const episodes = items.filter((episode) => isEpisodeOf(episode, item));
    // The rest of a show or season may still have to come out, but an entry is about its day
    const isCompleted =
      episodes.length > 0 &&
      episodes.every(({ state }) => state === "completed");

    entries.push({
      ...item,
      ...describe(item, items),
      displayType: getDisplayType(item),
      posterPath: ("show" in item ? item.show : item).posterPath ?? null,
      state: isCompleted ? "completed" : item.state,
    });
  }

  return entries;
}
