import { cn } from "cn";
import { io } from "next/cache";

import { fly } from "#components/_animations/fly.ts";
import { query } from "#lib/graphql/client.ts";

import {
  releaseGroup,
  releaseTags,
} from "../../../../../_components/source-file/release-tags.ts";
import { SourceFile } from "../../../../../_components/source-file/source-file.tsx";
import { fetchSeasonState } from "../../../_data-access/fetch-season-state";
import { GET_EPISODE_SOURCE } from "../_queries/get-episode-source.query.ts";

/**
 * Fetches the file riven pulled for an episode.
 *
 * @param id The Riven ID of the episode
 */
async function fetchEpisodeSource(id: string) {
  await io();

  const { data, error } = await query({
    query: GET_EPISODE_SOURCE,
    variables: { id },
    // Riven only shows the release to admins, so anyone else gets the file without it
    errorPolicy: "all",
  });

  if (error && !data) {
    throw error;
  }

  return data?.mediaItemById;
}

interface EpisodeSourceFileProps {
  showId: string;
  seasonNumber: number;
  episodeNumber: number;
  /**
   * `aside` for the More Details column beside the overview on a wide
   * screen, as movies have; `section` for under the overview otherwise.
   */
  variant: "aside" | "section";
}

/**
 * The file riven pulled for an episode. Shows nothing until riven has one,
 * not even its column.
 */
export async function EpisodeSourceFile({
  showId,
  seasonNumber,
  episodeNumber,
  variant,
}: EpisodeSourceFileProps) {
  const season = await fetchSeasonState(showId, seasonNumber);
  const episode = season?.episodes.find(
    ({ number }) => number === episodeNumber,
  );

  if (!episode) {
    return null;
  }

  const source = await fetchEpisodeSource(episode.id);
  const [entry] = source?.mediaEntries ?? [];

  if (!entry) {
    return null;
  }

  const parsedData = source?.activeStream?.parsedData;
  const file = (
    <SourceFile
      filename={entry.originalFilename}
      size={entry.fileSize.size}
      units={entry.fileSize.units}
      provider={entry.provider}
      tags={releaseTags(parsedData)}
      group={releaseGroup(parsedData)}
    />
  );

  if (variant === "aside") {
    return (
      <div
        className="
          hidden
          details-wide:ml-6 details-wide:block details-wide:w-160
        "
      >
        <section
          className={cn(
            `
              border-l border-foreground/10 pl-8 text-sm delay-300
              animation-duration-400
            `,
            fly,
          )}
        >
          <h2
            className="
              border-b border-foreground/10 pb-3 text-xs font-semibold
              tracking-wider text-muted-foreground uppercase
            "
          >
            More Details
          </h2>
          <div className="py-3">{file}</div>
        </section>
      </div>
    );
  }

  return (
    <div
      className={cn(
        `
          max-w-4xl border-t border-foreground/10 pt-4 text-sm delay-300
          animation-duration-400
          details-wide:hidden
        `,
        fly,
      )}
    >
      {file}
    </div>
  );
}
