import { formatEpisodeCode } from "../../more-details.ts";

interface FullTitleParts {
  /** The item's own title: a movie's or a show's, "Season 2", or an episode's */
  title: string;
  /** The show's title, for a season or an episode */
  showTitle?: string | undefined;
  seasonNumber?: number | undefined;
  episodeNumber?: number | undefined;
}

/**
 * An item's title with its show's, for a season or an episode, like
 * `Sweet Home: Season 2` or `Sweet Home: S02E01 · Episode 1`.
 */
export function formatFullTitle({
  title,
  showTitle,
  seasonNumber,
  episodeNumber,
}: FullTitleParts) {
  if (showTitle === undefined || seasonNumber === undefined) {
    return title;
  }

  if (episodeNumber === undefined) {
    return `${showTitle}: ${title}`;
  }

  return `${showTitle}: ${formatEpisodeCode(seasonNumber, episodeNumber)} · ${title}`;
}
