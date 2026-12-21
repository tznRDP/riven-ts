import { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";

import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";

/** Gives the show's episodes' entries the same lost torrent, like a season pack */
async function packEntries(
  em: EntityManager,
  episodes: { getMediaEntries: () => Promise<MediaEntry[]> }[],
) {
  const entriesByEpisode = await Promise.all(
    episodes.map(async (episode) => episode.getMediaEntries()),
  );
  const entries = entriesByEpisode.flat();

  for (const entry of entries) {
    entry.providerDownloadId = "lost-pack";
    entry.downloadUrl = `https://example.com/lost/${entry.originalFilename}`;
  }

  await em.persist(entries).flush();

  return entries;
}

const fileFor = (entry: MediaEntry): DebridFile => ({
  name: entry.originalFilename,
  path: `/pack/${entry.originalFilename}`,
  size: entry.fileSize,
  link: `https://example.com/fresh/${entry.originalFilename}`,
});

async function reload(em: EntityManager, entries: MediaEntry[]) {
  return em
    .fork()
    .find(
      MediaEntry,
      { id: { $in: entries.map(({ id }) => id) } },
      { orderBy: { originalFilename: "asc" } },
    );
}

it("points every entry from the lost torrent at the torrent added again", async ({
  em,
  completedShowContext: { episodes },
  services: { mediaEntryService },
}) => {
  const entries = await packEntries(em, episodes);
  const [entry] = entries;

  expect.assert(entry);
  expect(entries.length).toBeGreaterThan(1);

  const refreshed = await mediaEntryService.refreshDownload(entry, {
    torrentId: "pack-added-again",
    files: entries.map(fileFor),
  });

  expect(refreshed.map(({ id }) => id).toSorted()).toStrictEqual(
    entries.map(({ id }) => id).toSorted(),
  );

  for (const saved of await reload(em, entries)) {
    expect(saved).toMatchObject({
      providerDownloadId: "pack-added-again",
      downloadUrl: `https://example.com/fresh/${saved.originalFilename}`,
    });
  }
});

it("leaves an entry whose file isn't in the torrent added again", async ({
  em,
  completedShowContext: { episodes },
  services: { mediaEntryService },
}) => {
  const [entry, missing, ...rest] = await packEntries(em, episodes);

  expect.assert(entry && missing);

  const refreshed = await mediaEntryService.refreshDownload(entry, {
    torrentId: "pack-added-again",
    files: [
      fileFor(entry),
      // The same name, but not the same file
      { ...fileFor(missing), size: missing.fileSize + 1 },
      ...rest.map(fileFor),
    ],
  });

  expect(refreshed.map(({ id }) => id)).not.toContain(missing.id);

  const [saved] = await reload(em, [missing]);

  expect(saved).toMatchObject({
    providerDownloadId: "lost-pack",
    downloadUrl: `https://example.com/lost/${missing.originalFilename}`,
  });
});

it("leaves entries from other torrents alone", async ({
  em,
  completedShowContext: { episodes },
  services: { mediaEntryService },
}) => {
  const [entry, other] = await packEntries(em, episodes);

  expect.assert(entry && other);

  other.providerDownloadId = "another-torrent";

  await em.persist(other).flush();

  const refreshed = await mediaEntryService.refreshDownload(entry, {
    torrentId: "pack-added-again",
    files: [fileFor(entry), fileFor(other)],
  });

  expect(refreshed.map(({ id }) => id)).toStrictEqual([entry.id]);

  const [saved] = await reload(em, [other]);

  expect(saved).toMatchObject({
    providerDownloadId: "another-torrent",
    downloadUrl: `https://example.com/lost/${other.originalFilename}`,
  });
});

it("changes nothing when riven didn't save which torrent an entry came from", async ({
  em,
  completedShowContext: { episodes },
  services: { mediaEntryService },
}) => {
  const entries = await packEntries(em, episodes);
  const [entry] = entries;

  expect.assert(entry);

  await expect(
    mediaEntryService.refreshDownload(
      { plugin: entry.plugin, provider: entry.provider },
      { torrentId: "pack-added-again", files: entries.map(fileFor) },
    ),
  ).resolves.toStrictEqual([]);

  for (const saved of await reload(em, entries)) {
    expect(saved.providerDownloadId).toBe("lost-pack");
  }
});
