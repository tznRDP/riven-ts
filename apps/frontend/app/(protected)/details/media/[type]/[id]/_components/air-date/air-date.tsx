import { Suspense } from "react";

import { formatCalendarDate, formatEpisodeCode } from "../more-details.ts";
import { fetchNextEpisode } from "./_data-access/fetch-next-episode.ts";
import { EpisodeLink } from "./episode-link.tsx";

import type { AirDateRow } from "../more-details.ts";

type AirDateTextProps = Pick<AirDateRow, "episode" | "date">;

function AirDateText({ episode, date }: AirDateTextProps) {
  return (
    <>
      {episode &&
        formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}
      {episode && date && " · "}
      {date && <time dateTime={date}>{formatCalendarDate(date)}</time>}
    </>
  );
}

interface NextEpisodeProps {
  showId: string;
  episode: NonNullable<AirDateRow["episode"]>;
  date: string | null;
}

async function NextEpisode({ showId, episode, date }: NextEpisodeProps) {
  const found = await fetchNextEpisode(showId, {
    ...episode,
    airDate: date,
  }).catch(() => null);

  if (!found) {
    return <AirDateText episode={episode} date={date} />;
  }

  return (
    <EpisodeLink showId={showId} {...found}>
      <AirDateText
        episode={{
          seasonNumber: found.season,
          episodeNumber: found.episode,
        }}
        date={date}
      />
    </EpisodeLink>
  );
}

interface AirDateProps extends AirDateTextProps {
  /** The TVDB ID of the show, for the episode to open on its page. */
  showId?: string | undefined;
}

/**
 * One of a show's air dates in More Details. The date of its next episode
 * links to the episode, as soon as that's found among the show's seasons.
 */
export function AirDate({ showId, episode, date }: AirDateProps) {
  const text = <AirDateText episode={episode} date={date} />;

  if (!showId || !episode) {
    return text;
  }

  return (
    <Suspense fallback={text}>
      <NextEpisode showId={showId} episode={episode} date={date} />
    </Suspense>
  );
}
