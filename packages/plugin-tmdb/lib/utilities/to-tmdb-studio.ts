import { formatLightLogoUrl } from "./format-image-url.ts";

import type { TmdbStudio } from "../schema/types/tmdb-studio.type.ts";
import type { Studio } from "../schemas/studio.schema.ts";

export const toTmdbStudio = ({
  id,
  name,
  logo_path: logoPath,
}: Studio): TmdbStudio => ({
  id: id.toString(),
  name,
  logoUrl: formatLightLogoUrl(logoPath),
});
