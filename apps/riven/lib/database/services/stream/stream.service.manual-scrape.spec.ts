import { BlacklistedStream, Stream } from "@repo/util-plugin-sdk/dto/entities";

import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

const magnetInfoHash = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";

it("lists a media item's releases, with the one it uses and the blacklisted ones", async ({
  em,
  services: { streamService },
  completedMovieContext: { completedMovie, streams },
}) => {
  const [activeStream, otherStream] = streams;

  expect.assert(activeStream && otherStream);

  em.create(BlacklistedStream, {
    mediaItem: completedMovie,
    stream: otherStream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  const releases = await streamService.getMediaItemReleases(completedMovie.id);

  expect(releases.mediaItem.id).toBe(completedMovie.id);
  expect(
    releases.streams.map(({ infoHash }) => infoHash).toSorted(),
  ).toStrictEqual(streams.map(({ infoHash }) => infoHash).toSorted());
  expect(releases.activeInfoHash).toBe(activeStream.infoHash);
  expect(releases.blacklistedInfoHashes).toStrictEqual(
    new Set([otherStream.infoHash]),
  );
});

it("lists a release that's only blacklisted for the media item", async ({
  em,
  factories: { streamFactory },
  services: { streamService },
  scrapedMovieContext: { scrapedMovie },
}) => {
  const blacklistedStream = await streamFactory.createOne();

  em.create(BlacklistedStream, {
    mediaItem: scrapedMovie,
    stream: blacklistedStream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  const releases = await streamService.getMediaItemReleases(scrapedMovie.id);

  expect(releases.streams.map(({ infoHash }) => infoHash)).toContain(
    blacklistedStream.infoHash,
  );
  expect(releases.blacklistedInfoHashes).toStrictEqual(
    new Set([blacklistedStream.infoHash]),
  );
  expect(releases.activeInfoHash).toBeNull();
});

it("adds a release Riven doesn't know from a magnet link, named after the link", async ({
  em,
  services: { streamService },
  indexedMovieContext: { indexedMovie },
}) => {
  const stream = await streamService.addMediaItemRelease(indexedMovie.id, {
    infoHash: magnetInfoHash,
    name: "Batman.Begins.2005.1080p.BluRay.x264-GROUP",
  });

  expect(stream.infoHash).toBe(magnetInfoHash);
  expect(stream.parsedData.rawTitle).toBe(
    "Batman.Begins.2005.1080p.BluRay.x264-GROUP",
  );
  expect(stream.parsedData.resolution).toBe("1080p");

  await em.refreshOrFail(indexedMovie, { populate: ["streams"] });

  expect(indexedMovie.streams.map(({ infoHash }) => infoHash)).toContain(
    magnetInfoHash,
  );
});

it("names a release from a magnet link without a name after its info hash", async ({
  services: { streamService },
  indexedMovieContext: { indexedMovie },
}) => {
  const stream = await streamService.addMediaItemRelease(indexedMovie.id, {
    infoHash: magnetInfoHash,
    name: null,
  });

  expect(stream.parsedData.rawTitle).toBe(magnetInfoHash);
});

it("adds a release Riven already knows without changing it", async ({
  em,
  services: { streamService },
  scrapedMovieContext: {
    streams: [stream],
  },
  indexedMovieContext: { indexedMovie },
}) => {
  expect.assert(stream);

  const added = await streamService.addMediaItemRelease(indexedMovie.id, {
    infoHash: stream.infoHash,
    name: "Something.Else.2024.720p",
  });

  expect(added.parsedData.rawTitle).toBe(stream.parsedData.rawTitle);

  await expect(em.count(Stream, { infoHash: stream.infoHash })).resolves.toBe(
    1,
  );
});

it("gets a release ready for a manual scrape: added to the item and off the blacklist everywhere", async ({
  em,
  services: { streamService },
  completedMovieContext: {
    streams: [stream],
  },
  indexedMovieContext: { indexedMovie },
}) => {
  expect.assert(stream);

  em.create(BlacklistedStream, {
    mediaItem: indexedMovie,
    stream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  await streamService.prepareManualScrape(indexedMovie.id, stream.infoHash);

  await expect(
    em.count(BlacklistedStream, { stream: stream.infoHash }),
  ).resolves.toBe(0);

  await em.refreshOrFail(indexedMovie, { populate: ["streams"] });

  expect(indexedMovie.streams.map(({ infoHash }) => infoHash)).toContain(
    stream.infoHash,
  );
});

it("gets a release ready for a manual scrape of a season or a show", async ({
  em,
  factories: { streamFactory },
  services: { streamService },
  indexedShowContext: {
    indexedShow,
    seasons: [season],
  },
}) => {
  expect.assert(season);

  for (const item of [season, indexedShow]) {
    const stream = await streamFactory.createOne();

    await streamService.prepareManualScrape(item.id, stream.infoHash);

    await em.refreshOrFail(item, { populate: ["streams"] });

    expect(item.streams.map(({ infoHash }) => infoHash)).toContain(
      stream.infoHash,
    );
  }
});

it("adds a release from a magnet link to a season or a show", async ({
  em,
  services: { streamService },
  indexedShowContext: {
    indexedShow,
    seasons: [season],
  },
}) => {
  expect.assert(season);

  for (const item of [season, indexedShow]) {
    await streamService.addMediaItemRelease(item.id, {
      infoHash: magnetInfoHash,
      name: "Sweet.Home.S02.1080p.NF.WEB-DL",
    });

    await em.refreshOrFail(item, { populate: ["streams"] });

    expect(item.streams.map(({ infoHash }) => infoHash)).toContain(
      magnetInfoHash,
    );
  }
});

it("refuses a manual scrape of a release Riven doesn't know", async ({
  services: { streamService },
  indexedMovieContext: { indexedMovie },
}) => {
  await expect(
    streamService.prepareManualScrape(indexedMovie.id, magnetInfoHash),
  ).rejects.toThrow(
    `Riven doesn't know the release ${magnetInfoHash}; add it from its magnet link instead`,
  );
});

it("takes a release off the blacklist for every item, downloader and provider", async ({
  em,
  services: { streamService },
  completedShowContext: { completedShow, seasons, streams },
}) => {
  const [stream, otherStream] = streams;
  const [season] = seasons;

  expect.assert(stream && otherStream && season);

  for (const entry of [
    { mediaItem: completedShow, stream, provider: "test-provider" },
    { mediaItem: season, stream, provider: "other-provider" },
    { mediaItem: season, stream: otherStream, provider: "test-provider" },
  ]) {
    em.create(BlacklistedStream, { ...entry, plugin: "test-plugin" });

    // One at a time, as a batch of entities with composite keys can't be inserted
    await em.flush();
  }

  await expect(streamService.unblacklistStream(stream.infoHash)).resolves.toBe(
    2,
  );

  const remaining = await em.fork().find(BlacklistedStream, {});

  expect(remaining.map((entry) => entry.stream.infoHash)).toStrictEqual([
    otherStream.infoHash,
  ]);
});
