import { io } from "next/cache";

import { query } from "#lib/graphql/client.ts";

import {
  releaseGroup,
  releaseTags,
} from "../../../../../_components/source-file/release-tags.ts";
import { SourceFile } from "../../../../../_components/source-file/source-file.tsx";
import { SourceFileFrame } from "../../../_components/source-file-frame.tsx";
import { fetchSeasonState } from "../../../_data-access/fetch-season-state";
import { GET_EPISODE_SOURCE } from "../_queries/get-episode-source.query.ts";

import type { ComponentProps } from "react";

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
  variant: ComponentProps<typeof SourceFileFrame>["variant"];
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

  return (
    <SourceFileFrame variant={variant}>
      <SourceFile
        filename={entry.originalFilename}
        size={entry.fileSize.size}
        units={entry.fileSize.units}
        provider={entry.provider}
        tags={releaseTags(parsedData)}
        group={releaseGroup(parsedData)}
      />
    </SourceFileFrame>
  );
}
