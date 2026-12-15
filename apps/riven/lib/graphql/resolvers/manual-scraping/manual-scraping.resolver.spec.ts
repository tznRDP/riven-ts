import {
  BlacklistedStream,
  Movie,
  Season,
  Stream,
} from "@repo/util-plugin-sdk/dto/entities";

import { gql } from "@apollo/client";
import { expect, vi } from "vitest";

import { it } from "#__tests__/test-context.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { createQueue } from "#message-queue/utilities/create-queue.ts";

import type {
  ManualScrapingResolverSpecAddMagnetReleaseMutation,
  ManualScrapingResolverSpecAddMagnetReleaseMutationVariables,
  ManualScrapingResolverSpecGetReleasesQuery,
  ManualScrapingResolverSpecGetReleasesQueryVariables,
  ManualScrapingResolverSpecRescrapeReleasesMutation,
  ManualScrapingResolverSpecRescrapeReleasesMutationVariables,
  ManualScrapingResolverSpecStartManualScrapeMutation,
  ManualScrapingResolverSpecStartManualScrapeMutationVariables,
  ManualScrapingResolverSpecUnblacklistStreamMutation,
  ManualScrapingResolverSpecUnblacklistStreamMutationVariables,
} from "./manual-scraping.resolver.spec.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";
import type { ParsedData } from "@repo/util-rank-torrent-name";

// No downloader is asked unless a test says what one answers
vi.mock(import("./utilities/check-cached-releases.ts"), () => ({
  checkCachedReleases: vi.fn<() => Promise<Map<string, DebridFile[]> | null>>(
    async () => Promise.resolve(null),
  ),
}));

// No scraper is asked unless a test says what they find
vi.mock(import("./utilities/scrape-releases.ts"), () => ({
  scrapeReleases: vi.fn<() => Promise<Record<string, ParsedData>>>(async () =>
    Promise.resolve({}),
  ),
}));

const GET_RELEASES: TypedDocumentNode<
  ManualScrapingResolverSpecGetReleasesQuery,
  ManualScrapingResolverSpecGetReleasesQueryVariables
> = gql`
  query ManualScrapingResolverSpecGetReleases($mediaItemId: ID!) {
    manualScrapeReleases(mediaItemId: $mediaItemId) {
      stream {
        infoHash
      }
      isCurrent
      isBlacklisted
      isCached
      size
      rank
      filteredReason
    }
  }
`;

const RESCRAPE_RELEASES: TypedDocumentNode<
  ManualScrapingResolverSpecRescrapeReleasesMutation,
  ManualScrapingResolverSpecRescrapeReleasesMutationVariables
> = gql`
  mutation ManualScrapingResolverSpecRescrapeReleases($mediaItemId: ID!) {
    rescrapeReleases(mediaItemId: $mediaItemId)
  }
`;

const START_MANUAL_SCRAPE: TypedDocumentNode<
  ManualScrapingResolverSpecStartManualScrapeMutation,
  ManualScrapingResolverSpecStartManualScrapeMutationVariables
> = gql`
  mutation ManualScrapingResolverSpecStartManualScrape(
    $input: StartManualScrapeInput!
  ) {
    startManualScrape(input: $input)
  }
`;

const ADD_MAGNET_RELEASE: TypedDocumentNode<
  ManualScrapingResolverSpecAddMagnetReleaseMutation,
  ManualScrapingResolverSpecAddMagnetReleaseMutationVariables
> = gql`
  mutation ManualScrapingResolverSpecAddMagnetRelease(
    $mediaItemId: ID!
    $magnet: String!
  ) {
    addMagnetRelease(mediaItemId: $mediaItemId, magnet: $magnet)
  }
`;

const UNBLACKLIST_STREAM: TypedDocumentNode<
  ManualScrapingResolverSpecUnblacklistStreamMutation,
  ManualScrapingResolverSpecUnblacklistStreamMutationVariables
> = gql`
  mutation ManualScrapingResolverSpecUnblacklistStream($infoHash: ID!) {
    unblacklistStream(infoHash: $infoHash)
  }
`;

const magnetInfoHash = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";

it("lists an item's releases: the current one first, then cached, then the rest, with the blacklisted ones marked", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: { completedMovie, streams },
}) => {
  const [currentStream, cachedStream, blacklistedStream] = streams;

  expect.assert(currentStream && cachedStream && blacklistedStream);

  em.create(BlacklistedStream, {
    mediaItem: completedMovie,
    stream: blacklistedStream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  const { checkCachedReleases } =
    await import("./utilities/check-cached-releases.ts");

  vi.mocked(checkCachedReleases).mockResolvedValueOnce(
    new Map<string, DebridFile[]>([
      [
        cachedStream.infoHash,
        [
          { name: "a.mkv", path: "/a.mkv", size: 1000 },
          { name: "b.mkv", path: "/b.mkv", size: 234 },
        ],
      ],
    ]),
  );

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecGetReleasesQuery,
    ManualScrapingResolverSpecGetReleasesQueryVariables
  >(
    { query: GET_RELEASES, variables: { mediaItemId: completedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();

  const releases = body.singleResult.data?.manualScrapeReleases ?? [];

  expect(releases).toHaveLength(streams.length);
  expect(releases.slice(0, 2)).toMatchObject([
    {
      stream: { infoHash: currentStream.infoHash },
      isCurrent: true,
      isCached: false,
      size: null,
    },
    {
      stream: { infoHash: cachedStream.infoHash },
      isCurrent: false,
      isCached: true,
      size: 1234,
    },
  ]);
  expect(
    releases
      .filter(({ isBlacklisted }) => isBlacklisted)
      .map(({ stream }) => stream.infoHash),
  ).toStrictEqual([blacklistedStream.infoHash]);

  for (const { rank, filteredReason } of releases) {
    expect(rank === null).toBe(filteredReason !== null);
  }
});

it("lists releases without cache details when no downloader can be asked", async ({
  gqlContext,
  gqlServer,
  scrapedMovieContext: { scrapedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecGetReleasesQuery,
    ManualScrapingResolverSpecGetReleasesQueryVariables
  >(
    { query: GET_RELEASES, variables: { mediaItemId: scrapedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();

  const releases = body.singleResult.data?.manualScrapeReleases ?? [];

  expect(releases.length).toBeGreaterThan(0);
  expect(
    releases.every(({ isCached, size }) => isCached === null && size === null),
  ).toBe(true);
});

it.for([
  {
    name: "list releases",
    document: GET_RELEASES,
    path: "manualScrapeReleases",
  },
  {
    name: "re-scrape an item's releases",
    document: RESCRAPE_RELEASES,
    path: "rescrapeReleases",
  },
  {
    name: "add a release from a magnet link",
    document: ADD_MAGNET_RELEASE,
    path: "addMagnetRelease",
  },
  {
    name: "take a release off the blacklist",
    document: UNBLACKLIST_STREAM,
    path: "unblacklistStream",
  },
])(
  "doesn't let a user who may not scrape by hand $name",
  async (
    { document, path },
    { gqlExecuteAs, userWithout, scrapedMovieContext: { scrapedMovie } },
  ) => {
    await expect(
      gqlExecuteAs(
        userWithout(mediaItemActionPermissions.manualScrape),
        document as TypedDocumentNode<unknown, Record<string, unknown>>,
        {
          mediaItemId: scrapedMovie.id,
          magnet: magnetInfoHash,
          infoHash: magnetInfoHash,
        },
      ),
    ).resolves.toStrictEqual({
      data: null,
      errors: [{ path, code: "UNAUTHORIZED" }],
    });
  },
);

it("re-scrapes an item, saving the releases it didn't have and leaving its state and scrape record alone", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: {
    completedMovie,
    streams: [existingStream],
  },
}) => {
  expect.assert(existingStream);

  const { scrapedAt, scrapedTimes, failedScrapeAttempts } = completedMovie;
  const { scrapeReleases } = await import("./utilities/scrape-releases.ts");
  const { parse } = await import("@repo/util-rank-torrent-name/parser");

  vi.mocked(scrapeReleases).mockResolvedValueOnce({
    [existingStream.infoHash]: existingStream.parsedData,
    [magnetInfoHash]: parse("Test.Movie.2020.2160p.UHD.BluRay.REMUX-GROUP"),
  });

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecRescrapeReleasesMutation,
    ManualScrapingResolverSpecRescrapeReleasesMutationVariables
  >(
    {
      query: RESCRAPE_RELEASES,
      variables: { mediaItemId: completedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.rescrapeReleases).toBe(1);

  const movie = await em
    .fork()
    .findOneOrFail(Movie, completedMovie.id, { populate: ["streams"] });

  expect(movie.streams.getIdentifiers("infoHash")).toContain(magnetInfoHash);
  expect(movie).toMatchObject({
    state: "completed",
    scrapedAt,
    scrapedTimes,
    failedScrapeAttempts,
  });
});

it("refuses to re-scrape an item that hasn't been requested", async ({
  em,
  gqlContext,
  gqlServer,
  seeders: { seedPartiallyRequestedShow },
}) => {
  const { show } = await seedPartiallyRequestedShow();
  const season = await em.findOneOrFail(Season, { show, isRequested: false });

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecRescrapeReleasesMutation,
    ManualScrapingResolverSpecRescrapeReleasesMutationVariables
  >(
    { query: RESCRAPE_RELEASES, variables: { mediaItemId: season.id } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    `${season.fullTitle} hasn't been requested`,
  );
});

it("doesn't let a user who may not scrape by hand start a manual scrape", async ({
  gqlExecuteAs,
  userWithout,
  scrapedMovieContext: {
    scrapedMovie,
    streams: [stream],
  },
}) => {
  expect.assert(stream);

  await expect(
    gqlExecuteAs(
      userWithout(mediaItemActionPermissions.manualScrape),
      START_MANUAL_SCRAPE,
      { input: { mediaItemId: scrapedMovie.id, infoHash: stream.infoHash } },
    ),
  ).resolves.toStrictEqual({
    data: null,
    errors: [{ path: "startManualScrape", code: "UNAUTHORIZED" }],
  });
});

it("starts a manual scrape: the release comes off the blacklist and the item's job is replaced by one that downloads it", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: { completedMovie, streams },
}) => {
  const [, pickedStream] = streams;

  expect.assert(pickedStream);

  em.create(BlacklistedStream, {
    mediaItem: completedMovie,
    stream: pickedStream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  const queue = createQueue("process-media-item");
  const { flow } = await import("#message-queue/flows/producer.ts");
  const { job: previousJob } = await flow.add({
    name: "process",
    queueName: "process-media-item",
    opts: { deduplication: { id: `process-movie-${completedMovie.id}` } },
  });

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecStartManualScrapeMutation,
    ManualScrapingResolverSpecStartManualScrapeMutationVariables
  >(
    {
      query: START_MANUAL_SCRAPE,
      variables: {
        input: {
          mediaItemId: completedMovie.id,
          infoHash: pickedStream.infoHash.toUpperCase(),
        },
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.startManualScrape).toBe(true);

  await expect(
    em.fork().count(BlacklistedStream, { stream: pickedStream.infoHash }),
  ).resolves.toBe(0);

  const jobs = await queue.getJobs();

  expect(jobs.map(({ id }) => id)).not.toContain(previousJob.id);
  expect(jobs.map(({ data }) => data)).toMatchObject([
    {
      step: "download",
      isRootItem: true,
      mediaItem: { id: completedMovie.id },
      manualScrape: { infoHash: pickedStream.infoHash },
    },
  ]);
});

it("refuses a manual scrape for an item that hasn't been requested", async ({
  em,
  gqlContext,
  gqlServer,
  seeders: { seedPartiallyRequestedShow },
  stream,
}) => {
  const { show } = await seedPartiallyRequestedShow();
  const season = await em.findOneOrFail(Season, { show, isRequested: false });

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecStartManualScrapeMutation,
    ManualScrapingResolverSpecStartManualScrapeMutationVariables
  >(
    {
      query: START_MANUAL_SCRAPE,
      variables: {
        input: { mediaItemId: season.id, infoHash: stream.infoHash },
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    `${season.fullTitle} hasn't been requested`,
  );
});

it("refuses a manual scrape with something that isn't an info hash", async ({
  gqlContext,
  gqlServer,
  scrapedMovieContext: { scrapedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecStartManualScrapeMutation,
    ManualScrapingResolverSpecStartManualScrapeMutationVariables
  >(
    {
      query: START_MANUAL_SCRAPE,
      variables: {
        input: { mediaItemId: scrapedMovie.id, infoHash: "batman-begins" },
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    "batman-begins isn't a valid info hash",
  );
});

it("adds a release from a magnet link to the item", async ({
  em,
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecAddMagnetReleaseMutation,
    ManualScrapingResolverSpecAddMagnetReleaseMutationVariables
  >(
    {
      query: ADD_MAGNET_RELEASE,
      variables: {
        mediaItemId: indexedMovie.id,
        magnet: `magnet:?xt=urn:btih:${magnetInfoHash}&dn=Batman.Begins.2005.1080p.BluRay.x264-GROUP`,
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.addMagnetRelease).toBe(magnetInfoHash);

  const movie = await em
    .fork()
    .findOneOrFail(Movie, indexedMovie.id, { populate: ["streams"] });

  expect(movie.streams.map(({ infoHash }) => infoHash)).toStrictEqual([
    magnetInfoHash,
  ]);
});

it("refuses a magnet link without an info hash", async ({
  em,
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecAddMagnetReleaseMutation,
    ManualScrapingResolverSpecAddMagnetReleaseMutationVariables
  >(
    {
      query: ADD_MAGNET_RELEASE,
      variables: { mediaItemId: indexedMovie.id, magnet: "Batman Begins" },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    "Paste a magnet link (magnet:?xt=urn:btih:...) or a 40-character info hash",
  );

  await expect(em.fork().count(Stream, {})).resolves.toBe(0);
});

it("takes a release off the blacklist", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
}) => {
  expect.assert(stream);

  em.create(BlacklistedStream, {
    mediaItem: completedMovie,
    stream,
    plugin: "test-plugin",
    provider: "test-provider",
  });

  await em.flush();

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecUnblacklistStreamMutation,
    ManualScrapingResolverSpecUnblacklistStreamMutationVariables
  >(
    { query: UNBLACKLIST_STREAM, variables: { infoHash: stream.infoHash } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.unblacklistStream).toBe(true);

  await expect(em.fork().count(BlacklistedStream, {})).resolves.toBe(0);
});
