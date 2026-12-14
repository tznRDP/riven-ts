import { fetchPackSource } from "./pack-source.ts";
import { SourceFile } from "./source-file.tsx";

import type { SourceFileProps } from "./source-file.tsx";
import type { Pack } from "./summarise-pack.ts";

interface PackSourceProps {
  pack: Pack;
  variant: NonNullable<SourceFileProps["variant"]>;
}

/**
 * A pack riven grabbed for a whole show or season: the release's name, its
 * files' total size and how many there are, its tags, and where it came from.
 */
export function PackSource({ pack, variant }: PackSourceProps) {
  return (
    <SourceFile
      label="Source"
      filename={pack.name}
      fileCount={pack.fileCount}
      size={pack.size}
      units="GiB"
      provider={pack.provider}
      tags={pack.tags}
      group={pack.group}
      variant={variant}
    />
  );
}

interface PackSourceFileProps {
  /** The Riven ID of the show or season */
  mediaItemId: string;
  variant: PackSourceProps["variant"];
}

/**
 * Looks up the pack riven grabbed for a show or season, and shows it. Shows
 * nothing if riven didn't grab it as one.
 */
export async function PackSourceFile({
  mediaItemId,
  variant,
}: PackSourceFileProps) {
  const pack = await fetchPackSource(mediaItemId);

  return pack && <PackSource pack={pack} variant={variant} />;
}
