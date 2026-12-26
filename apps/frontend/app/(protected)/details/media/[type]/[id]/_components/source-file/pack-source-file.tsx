import { fetchPackSource } from "./fetch-pack-source.ts";
import { PackSource } from "./pack-source.tsx";

import type { ComponentProps } from "react";

interface PackSourceFileProps extends Pick<
  ComponentProps<typeof PackSource>,
  "variant"
> {
  /** The Riven ID of the show */
  showId: string;
}

/**
 * Looks up the pack riven grabbed for a whole show, and shows it. Shows
 * nothing if riven didn't grab the show as one.
 */
export async function PackSourceFile({ showId, variant }: PackSourceFileProps) {
  const pack = await fetchPackSource(showId);

  return pack && <PackSource pack={pack} variant={variant} />;
}
