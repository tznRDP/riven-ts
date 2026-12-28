import { MediaEntry, Movie } from "@repo/util-plugin-sdk/dto/entities";

import { RequestContext, ref, wrap } from "@mikro-orm/core";
import path from "node:path";
import { expect } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { redisCache } from "#utilities/redis-cache.ts";
import { attrCache } from "#vfs/utilities/attr-cache.ts";
import { getVfsPath } from "#vfs/utilities/get-vfs-path.ts";

import type { UUID } from "node:crypto";

const otherPath = "/movies/Other (2021) {tmdb-2}";

const it = baseIt
  /** A completed movie, with its file and folders cached as if someone just looked at them */
  .extend(
    "cachedMovie",
    async ({ completedMovieContext: { completedMovie: movie } }) => {
      const [mediaEntry] = await movie.getMediaEntries();

      expect.assert(mediaEntry);

      const filePath = getVfsPath(mediaEntry);
      const folderPath = path.dirname(filePath);

      attrCache.clear();

      for (const cachedPath of [
        filePath,
        folderPath,
        "/movies",
        "/",
        otherPath,
      ]) {
        attrCache.set(cachedPath, { size: 0 });
      }

      return { movie, filePath, folderPath };
    },
  )
  /** Resets an item the way a request does, which removes its files without loading them first */
  .extend(
    "resetItem",
    ({ orm, services: { mediaItemService } }) =>
      async (id: UUID) =>
        RequestContext.create(orm.em, async () =>
          mediaItemService.resetMediaItem(
            await mediaItemService.getMediaItemById(id),
          ),
        ),
  );

const getNote = async (movie: Movie) =>
  redisCache.get(`removed-file:${movie.id}`);

it("has the VFS forget a file that's removed and its folders, and notes which one the item lost", async ({
  cachedMovie: { movie, filePath },
  resetItem,
}) => {
  await resetItem(movie.id);

  expect([...attrCache.keys()]).toStrictEqual([otherPath]);

  await expect(getNote(movie)).resolves.toBe(filePath);
});

it("does the same for each episode when a show is reset", async ({
  completedShowContext: { completedShow, episodes },
  resetItem,
}) => {
  const filePaths = new Map<string, string>();

  for (const episode of episodes) {
    const [mediaEntry] = await episode.getMediaEntries();

    expect.assert(mediaEntry);

    filePaths.set(episode.id, getVfsPath(mediaEntry));
  }

  expect(filePaths.size).toBeGreaterThan(1);

  for (const filePath of filePaths.values()) {
    attrCache.set(filePath, { size: 0 });
    attrCache.set(path.dirname(filePath), { size: 0 });
  }

  await resetItem(completedShow.id);

  for (const [episodeId, filePath] of filePaths) {
    expect(attrCache.has(filePath)).toBe(false);
    expect(attrCache.has(path.dirname(filePath))).toBe(false);

    await expect(redisCache.get(`removed-file:${episodeId}`)).resolves.toBe(
      filePath,
    );
  }
});

it("knows which file goes when another one takes its place in the same step", async ({
  cachedMovie: { movie, filePath },
  em,
  factories: { mediaEntryFactory },
}) => {
  const reloadedMovie = await em.findOneOrFail(Movie, movie.id);

  reloadedMovie.filesystemEntries.removeAll();
  reloadedMovie.filesystemEntries.add(
    mediaEntryFactory.makeEntity({
      mediaItem: ref(reloadedMovie),
      originalFilename: "movie.mp4",
    }),
  );

  await em.flush();

  expect([...attrCache.keys()]).toStrictEqual([otherPath]);

  await expect(getNote(movie)).resolves.toBe(filePath);

  const mediaEntries = await movie.getMediaEntries();

  expect(mediaEntries.map((entry) => getVfsPath(entry))).toStrictEqual([
    filePath.replace(/\.mkv$/u, ".mp4"),
  ]);
});

it("leaves a file alone that stays while the others are cleared", async ({
  cachedMovie: { movie, filePath },
  em,
}) => {
  const reloadedMovie = await em.findOneOrFail(Movie, movie.id);
  const mediaEntries = await em.find(MediaEntry, { mediaItem: reloadedMovie });

  // Without loading the movie's files first, this clears all but these
  reloadedMovie.filesystemEntries.set(mediaEntries);

  await em.flush();

  expect(attrCache.has(filePath)).toBe(true);

  await expect(getNote(movie)).resolves.toBeUndefined();
  await expect(movie.getMediaEntries()).resolves.toHaveLength(1);
});

it("has the VFS forget the folders of a file that's added", async ({
  cachedMovie: { movie, filePath },
  em,
  factories: { mediaEntryFactory },
}) => {
  em.persist(
    mediaEntryFactory.makeEntity({
      mediaItem: ref(await em.findOneOrFail(Movie, movie.id)),
      originalFilename: "movie.mp4",
    }),
  );

  await em.flush();

  expect(new Set(attrCache.keys())).toStrictEqual(
    new Set([filePath, otherPath]),
  );

  await expect(getNote(movie)).resolves.toBeUndefined();
});

it("knows the path of a removed file that was only loaded as a reference", async ({
  cachedMovie: { movie, filePath },
  em,
}) => {
  const reloadedMovie = await em
    .getRepository(Movie)
    .findOneOrFail(movie.id, { populate: ["filesystemEntries:ref"] });

  const [mediaEntry] = reloadedMovie.filesystemEntries;

  expect.assert(mediaEntry);
  expect(wrap(mediaEntry).isInitialized()).toBe(false);

  reloadedMovie.filesystemEntries.removeAll();

  await em.flush();

  expect([...attrCache.keys()]).toStrictEqual([otherPath]);

  await expect(getNote(movie)).resolves.toBe(filePath);
  await expect(movie.getMediaEntries()).resolves.toHaveLength(0);
});

it("does nothing until the transaction has committed", async ({
  cachedMovie: { movie, folderPath },
  em,
}) => {
  await em.transactional(async (transactionEm) => {
    const reloadedMovie = await transactionEm.findOneOrFail(Movie, movie.id);

    reloadedMovie.filesystemEntries.removeAll();

    await transactionEm.flush();

    expect(attrCache.has(folderPath)).toBe(true);

    await expect(getNote(movie)).resolves.toBeUndefined();
  });

  expect(attrCache.has(folderPath)).toBe(false);

  await expect(getNote(movie)).resolves.toBeDefined();
});

it("does nothing if the transaction is rolled back", async ({
  cachedMovie: { movie, folderPath },
  em,
}) => {
  await expect(
    em.transactional(async (transactionEm) => {
      const reloadedMovie = await transactionEm.findOneOrFail(Movie, movie.id);

      reloadedMovie.filesystemEntries.removeAll();

      await transactionEm.flush();

      throw new Error("Rolled back");
    }),
  ).rejects.toThrow("Rolled back");

  expect(attrCache.has(folderPath)).toBe(true);

  await expect(getNote(movie)).resolves.toBeUndefined();
});
