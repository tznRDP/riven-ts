import { PackSource } from "../../../_components/source-file/pack-source-file.tsx";
import { fetchPackSource } from "../../../_components/source-file/pack-source.ts";
import { fetchSeasonState } from "../_data-access/fetch-season-state";
import { SourceFileFrame } from "./source-file-frame.tsx";

import type { ComponentProps } from "react";

interface SeasonSourceFileProps {
  showId: string;
  seasonNumber: number;
  variant: ComponentProps<typeof SourceFileFrame>["variant"];
}

/**
 * The pack riven grabbed a season in: a season pack, or a pack of the whole
 * show. Shows nothing, not even its column, if riven grabbed the season's
 * episodes one by one.
 */
export async function SeasonSourceFile({
  showId,
  seasonNumber,
  variant,
}: SeasonSourceFileProps) {
  const season = await fetchSeasonState(showId, seasonNumber);

  if (!season) {
    return null;
  }

  const pack = await fetchPackSource(season.id);

  if (!pack) {
    return null;
  }

  return (
    <SourceFileFrame variant={variant}>
      <PackSource pack={pack} variant="aside" />
    </SourceFileFrame>
  );
}
