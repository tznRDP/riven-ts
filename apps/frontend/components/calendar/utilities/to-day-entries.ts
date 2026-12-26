import type { MediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { EntertainmentItemData } from "#components/calendar/types.d.ts";

type EpisodeData = Extract<EntertainmentItemData, { type: "episode" }>;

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
      (item.number === 0 && isEpisodeOf(other, item))
    );
  }

  return (
    isEpisodeOf(item, other) && (other.type === "show" || other.number !== 0)
  );
}

/** An episode's part of a title, like `E03` in `Vinterhamn - S01E03`. */
const toEpisodeCode = ({ number }: EpisodeData) =>
  `E${number.toString().padStart(2, "0")}`;

/**
 * What an entry is called: by its season when all of that comes out that day,
 * and otherwise by the episodes that do, like `Vinterhamn - S01E01-E03`.
 */
function toTitle(item: EntertainmentItemData, items: EntertainmentItemData[]) {
  // A new show comes with its first season, which says more than its name does
  const season =
    item.type === "show"
      ? items.find(
          (other) =>
            other.type === "season" &&
            other.number === 1 &&
            other.primaryExternalId === item.primaryExternalId,
        )
      : item;

  if (season?.type !== "season") {
    return item.fullTitle;
  }

  const episodes = items
    .filter((episode) => isEpisodeOf(episode, season))
    .toSorted((a, b) => a.number - b.number);
  const [first, ...others] = episodes;
  const last = others.at(-1);

  if (!first) {
    return season.fullTitle;
  }

  // Of a season that's far off, the first episode can be the only one that's known
  if (!last) {
    return first.fullTitle;
  }

  if (episodes.length === season.totalEpisodes) {
    return season.fullTitle;
  }

  const isRange = last.number - first.number === others.length;

  return `${season.fullTitle}${
    isRange
      ? `${toEpisodeCode(first)}-${toEpisodeCode(last)}`
      : episodes.map(toEpisodeCode).join(", ")
  }`;
}

/**
 * The entries for what comes out on a day. A new show comes with its first
 * season and that season's first episodes, which would all say the same, so
 * there's one entry for them: the show's. A new season has one for its episodes
 * as well. Each is called after what comes out of it. With shows or seasons
 * filtered out, it's what's left of them that shows.
 *
 * @param items Everything that comes out that day
 * @param filters Which types of item to show
 */
export function toDayEntries(
  items: EntertainmentItemData[],
  filters: Record<MediaItemType, boolean>,
) {
  const shown = items.filter(({ type }) => filters[type]);
  const entries: EntertainmentItemData[] = [];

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
      fullTitle: toTitle(item, items),
      state: isCompleted ? "completed" : item.state,
    });
  }

  return entries;
}
