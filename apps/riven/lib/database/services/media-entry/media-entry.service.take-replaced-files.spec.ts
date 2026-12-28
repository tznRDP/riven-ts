import { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

import { ref } from "@mikro-orm/core";
import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { redisCache } from "#utilities/redis-cache.ts";
import { getVfsPath } from "#vfs/utilities/get-vfs-path.ts";

const it = baseIt
  .extend("removeFile", ({ em }) =>
    /** Returns where the file was */
    async ({ id }: MediaItem) => {
      const item = await em.findOneOrFail(MediaItem, id);
      const [mediaEntry] = await item.filesystemEntries.loadItems();

      expect.assert(mediaEntry);

      const path = getVfsPath(mediaEntry);

      item.filesystemEntries.removeAll();

      await em.flush();

      return path;
    },
  )
  .extend(
    "addFile",
    ({ em, factories: { mediaEntryFactory } }) =>
      async ({ id }: MediaItem, originalFilename: string) => {
        const item = await em.findOneOrFail(MediaItem, id);

        em.persist(
          mediaEntryFactory.makeEntity({
            mediaItem: ref(item) as never,
            originalFilename,
          }),
        );

        await em.flush();
      },
  );

it("tells once which file took the place of the one a movie lost", async ({
  addFile,
  completedMovieContext: { completedMovie },
  removeFile,
  services: { mediaEntryService },
}) => {
  const previousPath = await removeFile(completedMovie);

  expect(previousPath).toMatch(/^\/movies\/.+\.mkv$/u);

  await addFile(completedMovie, "movie.mp4");

  await expect(
    mediaEntryService.takeReplacedFiles([completedMovie.id]),
  ).resolves.toStrictEqual([
    { previousPath, path: previousPath.replace(/\.mkv$/u, ".mp4") },
  ]);

  await expect(
    mediaEntryService.takeReplacedFiles([completedMovie.id]),
  ).resolves.toStrictEqual([]);
});

it("only tells about the episodes that lost a file and have one under another name now", async ({
  addFile,
  completedShowContext: { episodes },
  removeFile,
  services: { mediaEntryService },
}) => {
  const [replaced, replacedUnderSameName, withoutFile, untouched] = episodes;

  expect.assert(replaced);
  expect.assert(replacedUnderSameName);
  expect.assert(withoutFile);
  expect.assert(untouched);

  const previousPath = await removeFile(replaced);
  const lostPath = await removeFile(withoutFile);

  await removeFile(replacedUnderSameName);
  await addFile(replaced, "episode.avi");
  await addFile(replacedUnderSameName, "episode.mkv");

  const itemIds = episodes.map(({ id }) => id);

  await expect(
    mediaEntryService.takeReplacedFiles(itemIds),
  ).resolves.toStrictEqual([
    { previousPath, path: previousPath.replace(/\.mkv$/u, ".avi") },
  ]);

  // It's still told about the last one when that gets a file later on
  await addFile(withoutFile, "episode.mp4");

  await expect(
    mediaEntryService.takeReplacedFiles(itemIds),
  ).resolves.toStrictEqual([
    {
      previousPath: lostPath,
      path: lostPath.replace(/\.mkv$/u, ".mp4"),
    },
  ]);
});

it("tells nothing, instead of failing the download, when it can't check", async ({
  completedMovieContext: { completedMovie },
  services: { mediaEntryService },
}) => {
  vi.spyOn(redisCache, "get").mockRejectedValue(new Error("Redis is away"));

  await expect(
    mediaEntryService.takeReplacedFiles([completedMovie.id]),
  ).resolves.toStrictEqual([]);
});
