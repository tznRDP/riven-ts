import { releaseGroup, releaseName, releaseTags } from "./release-tags.ts";
import { toGibibytes } from "./to-gibibytes.ts";

import type { GetPackSourceQuery } from "./_queries/get-pack-source.query.typegen.ts";

type Show = Extract<
  GetPackSourceQuery["mediaItemById"],
  { __typename: "Show" }
>;

export interface GrabbedItem extends Pick<Show, "activeStream"> {
  episodes: Show["seasons"][number]["episodes"];
}

/**
 * What a show or season was grabbed as, when riven took it in one release:
 * the release's name and tags, and the files its episodes got from it.
 *
 * @returns The pack, or `null` if no episode has a file from the release
 */
export function summarisePack({ activeStream: stream, episodes }: GrabbedItem) {
  if (!stream) {
    return null;
  }

  // Episodes riven grabbed some other way since keep their own release
  const files = episodes
    .filter(({ activeStream }) => activeStream?.infoHash === stream.infoHash)
    .flatMap(({ mediaEntries }) => mediaEntries);
  const [first] = files;

  if (!first) {
    return null;
  }

  return {
    name: releaseName(stream.parsedData) ?? stream.infoHash,
    /** In GiB */
    size: toGibibytes(
      files.reduce((total, { fileSize }) => total + fileSize.size, 0),
    ),
    fileCount: files.length,
    provider: first.provider,
    tags: releaseTags(stream.parsedData),
    group: releaseGroup(stream.parsedData),
  };
}

export type Pack = NonNullable<ReturnType<typeof summarisePack>>;
