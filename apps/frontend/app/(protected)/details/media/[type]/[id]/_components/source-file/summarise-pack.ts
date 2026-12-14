import { releaseGroup, releaseName, releaseTags } from "./release-tags.ts";

import type { GetPackSourceQuery } from "./_queries/get-pack-source.query.typegen.ts";

export type PackItem = Extract<
  GetPackSourceQuery["mediaItemById"],
  { __typename: "Show" | "Season" }
>;

const gibibyte = 1024 ** 3;

/**
 * What a show or season was grabbed as, when riven took it in one release:
 * the release's name and tags, and the files its episodes got from it.
 *
 * @returns The pack, or `null` if no episode has a file from the release
 */
export function summarisePack(item: PackItem) {
  const stream = item.activeStream;

  if (!stream) {
    return null;
  }

  const episodes =
    item.__typename === "Show"
      ? item.seasons.flatMap((season) => season.episodes)
      : item.episodes;
  // Episodes riven grabbed some other way since keep their own release
  const files = episodes
    .filter(({ activeStream }) => activeStream?.infoHash === stream.infoHash)
    .flatMap(({ mediaEntries }) => mediaEntries);
  const [first] = files;

  if (!first) {
    return null;
  }

  const bytes = files.reduce((total, { fileSize }) => total + fileSize.size, 0);

  return {
    name: releaseName(stream.parsedData) ?? stream.infoHash,
    /** In GiB, to one decimal, as riven gives an episode's size */
    size: Math.round((bytes / gibibyte) * 10) / 10,
    fileCount: files.length,
    provider: first.provider,
    tags: releaseTags(stream.parsedData),
    group: releaseGroup(stream.parsedData),
  };
}

export type Pack = NonNullable<ReturnType<typeof summarisePack>>;
