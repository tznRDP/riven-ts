import { onlyFor } from "../../_utilities/title-types.ts";

import type { DiscoverLists } from "../../_data-access/load-discover-page.ts";
import type { TitleType } from "../../_utilities/title-types.ts";

/** What a studio made: movies, shows, or both. */
export const studioLists = (studioId: string, type: TitleType): DiscoverLists =>
  onlyFor(type, { movie: { studioId }, show: { studioId } });
