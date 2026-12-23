import {
  BlacklistedStream,
  ItemRequest,
  Movie,
  Season,
  Stream,
} from "@repo/util-plugin-sdk/dto/entities";

import { gql } from "@apollo/client";
import { UnrecoverableError } from "bullmq";
import { DateTime } from "luxon";
import { randomUUID } from "node:crypto";
import { describe, expect, vi } from "vitest";

import { it } from "#__tests__/test-context.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { enqueueProcessItemRequest } from "#message-queue/flows/process-item-request/enqueue-process-item-request.ts";
import { processMediaItemProcessor } from "#message-queue/flows/process-media-item/process-media-item.processor.ts";
import { ProcessMediaItemFlow } from "#message-queue/flows/process-media-item/process-media-item.schema.ts";
import { downloadItemProcessor } from "#message-queue/flows/process-media-item/steps/download/download-item.processor.ts";
import { DownloadItemFlow } from "#message-queue/flows/process-media-item/steps/download/download-item.schema.ts";
import { FindValidTorrentFlow } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import { createQueue } from "#message-queue/utilities/create-queue.ts";
import { runSingleJob } from "#message-queue/utilities/run-single-job.ts";

import { checkCachedReleases } from "./utilities/check-cached-releases.ts";

import type { MovieIndexData } from "#database/services/indexer/utilities/persist-movie-indexer-data.ts";
import type { ShowIndexData } from "#database/services/indexer/utilities/persist-show-indexer-data.ts";
import type {
  ManualScrapingResolverSpecAddMagnetReleaseMutation,
  ManualScrapingResolverSpecAddMagnetReleaseMutationVariables,
  ManualScrapingResolverSpecGetFilesQuery,
  ManualScrapingResolverSpecGetFilesQueryVariables,
  ManualScrapingResolverSpecGetReleasesQuery,
  ManualScrapingResolverSpecGetReleasesQueryVariables,
  ManualScrapingResolverSpecManualScrapeProgressSubscription,
  ManualScrapingResolverSpecManualScrapeProgressSubscriptionVariables,
  ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
  ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables,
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
  scrapeReleases: vi.fn<
    () => Promise<{ results: Record<string, ParsedData>; foundCount: number }>
  >(async () => Promise.resolve({ results: {}, foundCount: 0 })),
}));

// Indexing a request runs a flow of plugin jobs: a test indexes it itself
vi.mock(
  import("#message-queue/flows/process-item-request/enqueue-process-item-request.ts"),
  { spy: true },
);

vi.mock(import("#message-queue/utilities/run-single-job.ts"), { spy: true });

const REQUEST_ITEM_FOR_MANUAL_SCRAPE: TypedDocumentNode<
  ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
  ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables
> = gql`
  mutation ManualScrapingResolverSpecRequestItemForManualScrape(
    $input: RequestItemInput!
    $seasonNumber: Int
    $episodeNumber: Int
  ) {
    requestItemForManualScrape(
      input: $input
      seasonNumber: $seasonNumber
      episodeNumber: $episodeNumber
    )
  }
`;

const GET_RELEASES: TypedDocumentNode<
  ManualScrapingResolverSpecGetReleasesQuery,
  ManualScrapingResolverSpecGetReleasesQueryVariables
> = gql`
  query ManualScrapingResolverSpecGetReleases($mediaItemId: ID!) {
    manualScrapeReleases(mediaItemId: $mediaItemId) {
      stream {
        infoHash
      }
      parsedData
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
    rescrapeReleases(mediaItemId: $mediaItemId) {
      foundCount
      fittingCount
      newCount
    }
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

const MANUAL_SCRAPE_PROGRESS: TypedDocumentNode<
  ManualScrapingResolverSpecManualScrapeProgressSubscription,
  ManualScrapingResolverSpecManualScrapeProgressSubscriptionVariables
> = gql`
  subscription ManualScrapingResolverSpecManualScrapeProgress($attemptId: ID!) {
    manualScrapeProgress(attemptId: $attemptId) {
      status
      failureReason
    }
  }
`;

const GET_FILES: TypedDocumentNode<
  ManualScrapingResolverSpecGetFilesQuery,
  ManualScrapingResolverSpecGetFilesQueryVariables
> = gql`
  query ManualScrapingResolverSpecGetFiles($mediaItemId: ID!, $infoHash: ID!) {
    manualScrapeFiles(mediaItemId: $mediaItemId, infoHash: $infoHash) {
      isCached
      files {
        path
        name
        size
        seasonNumber
        episodeNumbers
      }
      episodes {
        seasonNumber
        number
        absoluteNumber
        title
      }
    }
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

it("reads each release's name again, so what Riven reads from names now shows on releases found before", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
}) => {
  expect.assert(stream);

  // Found before HDR10P was read as HDR10+
  const rawTitle = "Test.Movie.2020.2160p.WEB-DL.DV.HDR10P.H265-GROUP";

  await em.nativeUpdate(
    Stream,
    { infoHash: stream.infoHash },
    { parsedData: { ...stream.parsedData, rawTitle, hdr: ["DV"] } },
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

  const release = body.singleResult.data?.manualScrapeReleases.find(
    (item) => item.stream.infoHash === stream.infoHash,
  );

  expect(release?.parsedData).toMatchObject({
    rawTitle,
    hdr: ["DV", "HDR10+"],
  });
});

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

  // A third release the scrapers found didn't fit the movie
  vi.mocked(scrapeReleases).mockResolvedValueOnce({
    results: {
      [existingStream.infoHash]: existingStream.parsedData,
      [magnetInfoHash]: parse("Test.Movie.2020.2160p.UHD.BluRay.REMUX-GROUP"),
    },
    foundCount: 3,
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
  expect(
    structuredClone(body.singleResult.data?.rescrapeReleases),
  ).toStrictEqual({
    foundCount: 3,
    fittingCount: 2,
    newCount: 1,
  });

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

  await expect(
    em.fork().count(BlacklistedStream, { stream: pickedStream.infoHash }),
  ).resolves.toBe(0);

  const jobs = await queue.getJobs();

  expect(jobs.map(({ id }) => id)).not.toContain(previousJob.id);
  expect(jobs).toMatchObject([
    {
      id: body.singleResult.data?.startManualScrape,
      data: {
        step: "download",
        isRootItem: true,
        mediaItem: { id: completedMovie.id },
        manualScrape: { infoHash: pickedStream.infoHash },
      },
    },
  ]);
});

it("tells why a release picked by hand couldn't be used", async ({
  createFlowWorker,
  gqlContext,
  gqlServer,
  gqlSubscribe,
  completedMovieContext: { completedMovie, streams },
}) => {
  const [, pickedStream] = streams;
  const failureReason =
    "TorBox couldn't find the release (404). Try it again later, or select another.";

  expect.assert(pickedStream);

  createFlowWorker(
    FindValidTorrentFlow,
    vi.fn().mockResolvedValue({ failureReason }),
  );
  createFlowWorker(DownloadItemFlow, downloadItemProcessor);

  const { queue } = createFlowWorker(
    ProcessMediaItemFlow,
    processMediaItemProcessor,
  );

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecStartManualScrapeMutation,
    ManualScrapingResolverSpecStartManualScrapeMutationVariables
  >(
    {
      query: START_MANUAL_SCRAPE,
      variables: {
        input: {
          mediaItemId: completedMovie.id,
          infoHash: pickedStream.infoHash,
        },
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");

  const attemptId = body.singleResult.data?.startManualScrape;

  expect.assert(attemptId);

  const job = await queue.getJob(attemptId);

  expect.assert(job);

  await expect(runSingleJob(job)).rejects.toThrow(failureReason);

  const { nextEvent } = await gqlSubscribe(MANUAL_SCRAPE_PROGRESS, {
    attemptId,
  });

  await expect(nextEvent).resolves.toStrictEqual({
    data: { manualScrapeProgress: { status: "FAILED", failureReason } },
  });
});

it("tells when a release picked by hand is in", async ({
  createFlowWorker,
  gqlSubscribe,
}) => {
  const { queue } = createFlowWorker(ProcessMediaItemFlow, vi.fn());
  const job = await queue.add("process", {});

  await runSingleJob(job);

  const { nextEvent } = await gqlSubscribe(MANUAL_SCRAPE_PROGRESS, {
    attemptId: String(job.id),
  });

  await expect(nextEvent).resolves.toStrictEqual({
    data: {
      manualScrapeProgress: { status: "SUCCEEDED", failureReason: null },
    },
  });
});

it("tells what went wrong when a manual scrape breaks down before the download", async ({
  createFlowWorker,
  gqlSubscribe,
}) => {
  const { queue } = createFlowWorker(
    ProcessMediaItemFlow,
    vi
      .fn()
      .mockRejectedValue(
        new UnrecoverableError("\u{1B}[1mTest Movie\u{1B}[22m is gone"),
      ),
  );
  const job = await queue.add("process", {});

  await expect(runSingleJob(job)).rejects.toThrow("is gone");

  const { nextEvent } = await gqlSubscribe(MANUAL_SCRAPE_PROGRESS, {
    attemptId: String(job.id),
  });

  // Without the bold it has in the log
  await expect(nextEvent).resolves.toStrictEqual({
    data: {
      manualScrapeProgress: {
        status: "FAILED",
        failureReason: "Test Movie is gone",
      },
    },
  });
});

it("tells that a manual scrape is still going", async ({
  createFlowWorker,
  gqlSubscribe,
}) => {
  const { queue, worker } = createFlowWorker(ProcessMediaItemFlow, vi.fn());

  // Closed, so the job stays where it is
  await worker.close();

  const job = await queue.add("process", {});
  const { nextEvent } = await gqlSubscribe(MANUAL_SCRAPE_PROGRESS, {
    attemptId: String(job.id),
  });

  await expect(nextEvent).resolves.toStrictEqual({
    data: {
      manualScrapeProgress: { status: "IN_PROGRESS", failureReason: null },
    },
  });
});

it("tells that a manual scrape was stopped, as when another release is picked", async ({
  createFlowWorker,
  gqlSubscribe,
}) => {
  const { queue, worker } = createFlowWorker(ProcessMediaItemFlow, vi.fn());

  await worker.close();

  const job = await queue.add("process", {});

  await job.remove();

  const { nextEvent } = await gqlSubscribe(MANUAL_SCRAPE_PROGRESS, {
    attemptId: String(job.id),
  });

  await expect(nextEvent).resolves.toStrictEqual({
    data: { manualScrapeProgress: { status: "STOPPED", failureReason: null } },
  });
});

it("doesn't let a user who may not scrape by hand follow a manual scrape", async ({
  gqlSubscribe,
  userWithout,
}) => {
  await expect(
    gqlSubscribe(
      MANUAL_SCRAPE_PROGRESS,
      { attemptId: randomUUID() },
      userWithout(mediaItemActionPermissions.manualScrape),
    ),
  ).rejects.toThrow("UNAUTHORIZED");
});

it("gets a season's release with its files mapped by hand", async ({
  gqlContext,
  gqlServer,
  indexedShowContext: {
    seasons: [season],
  },
  stream,
}) => {
  expect.assert(season);

  const queue = createQueue("process-media-item");
  const files = [
    {
      path: "/Show.S01/Show.S01E01-E02.mkv",
      seasonNumber: season.number,
      episodeNumbers: [1, 2],
    },
  ];

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecStartManualScrapeMutation,
    ManualScrapingResolverSpecStartManualScrapeMutationVariables
  >(
    {
      query: START_MANUAL_SCRAPE,
      variables: {
        input: { mediaItemId: season.id, infoHash: stream.infoHash, files },
      },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();

  const jobs = await queue.getJobs();

  expect(jobs.map(({ data }) => data)).toMatchObject([
    {
      step: "download",
      mediaItem: { id: season.id },
      manualScrape: { infoHash: stream.infoHash, files },
    },
  ]);
});

it("refuses files mapped by hand for a movie, or a file without an episode", async ({
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
  indexedShowContext: {
    seasons: [season],
  },
  stream,
}) => {
  expect.assert(season);

  const cases: [
    string,
    { path: string; seasonNumber: number; episodeNumbers: number[] }[],
    string,
  ][] = [
    [
      indexedMovie.id,
      [{ path: "/Movie.mkv", seasonNumber: 1, episodeNumbers: [1] }],
      "A movie's files aren't mapped by hand",
    ],
    [
      season.id,
      [{ path: "/Show.S01E01.mkv", seasonNumber: 1, episodeNumbers: [] }],
      "Every file mapped by hand needs an episode",
    ],
  ];

  for (const [mediaItemId, files, message] of cases) {
    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecStartManualScrapeMutation,
      ManualScrapingResolverSpecStartManualScrapeMutationVariables
    >(
      {
        query: START_MANUAL_SCRAPE,
        variables: {
          input: {
            mediaItemId,
            infoHash: stream.infoHash,
            files,
          },
        },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.errors?.[0]?.message).toBe(message);
  }
});

it("maps a cached release's video files to a season's episodes", async ({
  gqlContext,
  gqlServer,
  indexedShowContext: {
    seasons: [season],
  },
  stream,
}) => {
  expect.assert(season);

  const [first, second] = season.episodes;

  expect.assert(first && second);

  vi.mocked(checkCachedReleases).mockResolvedValueOnce(
    new Map([
      [
        stream.infoHash,
        [
          {
            name: "Show.S01E01-E02.mkv",
            path: "/Show.S01/Show.S01E01-E02.mkv",
            size: 3_000_000_000,
          },
          { name: "Show.S01.nfo", path: "/Show.S01/Show.S01.nfo", size: 2000 },
        ],
      ],
    ]),
  );

  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecGetFilesQuery,
    ManualScrapingResolverSpecGetFilesQueryVariables
  >(
    {
      query: GET_FILES,
      variables: { mediaItemId: season.id, infoHash: stream.infoHash },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  // GraphQL's objects have no prototype, which toStrictEqual counts
  expect(
    structuredClone(body.singleResult.data?.manualScrapeFiles),
  ).toStrictEqual({
    isCached: true,
    files: [
      {
        path: "/Show.S01/Show.S01E01-E02.mkv",
        name: "Show.S01E01-E02.mkv",
        size: 3_000_000_000,
        seasonNumber: season.number,
        episodeNumbers: [first.number, second.number],
      },
    ],
    episodes: season.episodes.map((episode) => ({
      seasonNumber: season.number,
      number: episode.number,
      absoluteNumber: episode.absoluteNumber,
      title: episode.title,
    })),
  });
});

it.for([
  { name: "isn't cached", cachedFiles: new Map(), isCached: false },
  { name: "can't be checked", cachedFiles: null, isCached: null },
] as const)(
  "has no files for a release that $name",
  async (
    { cachedFiles, isCached },
    { gqlContext, gqlServer, season, stream },
  ) => {
    vi.mocked(checkCachedReleases).mockResolvedValueOnce(cachedFiles);

    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecGetFilesQuery,
      ManualScrapingResolverSpecGetFilesQueryVariables
    >(
      {
        query: GET_FILES,
        variables: { mediaItemId: season.id, infoHash: stream.infoHash },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.data?.manualScrapeFiles).toMatchObject({
      isCached,
      files: [],
    });
  },
);

it("has no files to map for a movie", async ({
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
  stream,
}) => {
  const { body } = await gqlServer.executeOperation<
    ManualScrapingResolverSpecGetFilesQuery,
    ManualScrapingResolverSpecGetFilesQueryVariables
  >(
    {
      query: GET_FILES,
      variables: { mediaItemId: indexedMovie.id, infoHash: stream.infoHash },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    `${indexedMovie.fullTitle} has no episodes`,
  );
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

describe("adding an item that isn't in the library for a manual scrape", () => {
  const movieData = (
    id: ItemRequest["id"],
    releaseDate: string | null,
  ): MovieIndexData => ({
    id,
    title: "Test Movie",
    imdbId: null,
    contentRating: "g",
    genres: [],
    type: "movie",
    runtime: 40,
    releaseDate,
  });

  const showData = (id: ItemRequest["id"]): ShowIndexData => ({
    id,
    title: "Test Show",
    imdbId: null,
    contentRating: "tv-14",
    genres: [],
    type: "show",
    network: "Test Network",
    status: "ended",
    seasons: Object.fromEntries(
      [1, 2].map((number) => [
        number,
        {
          number,
          title: null,
          episodes: [1, 2].map((episodeNumber) => ({
            absoluteNumber: (number - 1) * 2 + episodeNumber,
            contentRating: "tv-14" as const,
            number: episodeNumber,
            airedAt: DateTime.utc(2020, number, episodeNumber).toISO(),
            title: `Episode ${episodeNumber.toString()}`,
            runtime: 30,
          })),
        },
      ]),
    ),
  });

  it("adds a movie paused, as the indexing does, and returns its ID", async ({
    em,
    gqlContext,
    gqlServer,
    services: { indexerService, mediaItemService },
  }) => {
    const indexingJob = { id: "indexing-job" };

    vi.mocked(enqueueProcessItemRequest).mockImplementationOnce(
      async ({ item }) => {
        const { item: movie } = await indexerService.indexItem(
          movieData(item.id, DateTime.utc().minus({ years: 1 }).toISO()),
        );

        await mediaItemService.pauseIndexedItem(movie.id);

        return { job: indexingJob } as Awaited<
          ReturnType<typeof enqueueProcessItemRequest>
        >;
      },
    );
    vi.mocked(runSingleJob).mockResolvedValueOnce(undefined);

    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
      ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables
    >(
      {
        query: REQUEST_ITEM_FOR_MANUAL_SCRAPE,
        variables: {
          input: {
            type: "movie",
            tmdbId: "272",
            requestedBy: "user@example.com",
          },
        },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.errors).toBeUndefined();

    const fork = em.fork();
    const itemRequest = await fork.findOneOrFail(ItemRequest, {
      tmdbId: "272",
    });
    const movie = await fork.findOneOrFail(Movie, { itemRequest });

    expect(body.singleResult.data?.requestItemForManualScrape).toBe(movie.id);
    expect(movie.state).toBe("paused");
    expect(itemRequest.state).toBe("paused");
    expect(vi.mocked(runSingleJob)).toHaveBeenCalledWith(indexingJob, 75_000);
  });

  it("adds a show's season paused, and returns the season's ID", async ({
    em,
    gqlContext,
    gqlServer,
    services: { indexerService, mediaItemService },
  }) => {
    vi.mocked(enqueueProcessItemRequest).mockImplementationOnce(
      async ({ item }) => {
        const { item: show } = await indexerService.indexItem(
          showData(item.id),
        );

        await mediaItemService.pauseIndexedItem(show.id);

        return { job: {} } as Awaited<
          ReturnType<typeof enqueueProcessItemRequest>
        >;
      },
    );
    vi.mocked(runSingleJob).mockResolvedValueOnce(undefined);

    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
      ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables
    >(
      {
        query: REQUEST_ITEM_FOR_MANUAL_SCRAPE,
        variables: {
          input: {
            type: "show",
            tvdbId: "355774",
            requestedBy: "user@example.com",
            requestedSeasons: [2],
          },
          seasonNumber: 2,
        },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.errors).toBeUndefined();

    const season = await em.fork().findOneOrFail(Season, {
      number: 2,
      itemRequest: { tvdbId: "355774" },
    });

    expect(body.singleResult.data?.requestItemForManualScrape).toBe(season.id);
    expect(season.state).toBe("paused");
  });

  it("takes the item out again when it can't be indexed", async ({
    em,
    gqlContext,
    gqlServer,
  }) => {
    createQueue("process-item-request");

    vi.mocked(enqueueProcessItemRequest).mockResolvedValueOnce({
      job: {},
    } as Awaited<ReturnType<typeof enqueueProcessItemRequest>>);
    vi.mocked(runSingleJob).mockRejectedValueOnce(
      new Error("Job didn't settle in time"),
    );

    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
      ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables
    >(
      {
        query: REQUEST_ITEM_FOR_MANUAL_SCRAPE,
        variables: {
          input: {
            type: "movie",
            tmdbId: "274",
            requestedBy: "user@example.com",
          },
        },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.errors?.[0]?.message).toBe(
      "Job didn't settle in time",
    );

    await expect(em.fork().count(ItemRequest, { tmdbId: "274" })).resolves.toBe(
      0,
    );
  });

  it("refuses an item that's already in the library", async ({
    gqlContext,
    gqlServer,
    factories: { movieItemRequestFactory },
  }) => {
    await movieItemRequestFactory.createOne({
      tmdbId: "275",
      state: "completed",
    });

    const { body } = await gqlServer.executeOperation<
      ManualScrapingResolverSpecRequestItemForManualScrapeMutation,
      ManualScrapingResolverSpecRequestItemForManualScrapeMutationVariables
    >(
      {
        query: REQUEST_ITEM_FOR_MANUAL_SCRAPE,
        variables: {
          input: {
            type: "movie",
            tmdbId: "275",
            requestedBy: "user@example.com",
          },
        },
      },
      { contextValue: gqlContext },
    );

    expect.assert(body.kind === "single");
    expect(body.singleResult.errors?.[0]?.message).toBe(
      "It's already in the library",
    );
    expect(vi.mocked(enqueueProcessItemRequest)).not.toHaveBeenCalledWith(
      expect.objectContaining({
        item: expect.objectContaining({ tmdbId: "275" }),
      }),
    );
  });

  it("doesn't let a user who may not scrape by hand add one", async ({
    gqlExecuteAs,
    userWithout,
  }) => {
    await expect(
      gqlExecuteAs(
        userWithout(mediaItemActionPermissions.manualScrape),
        REQUEST_ITEM_FOR_MANUAL_SCRAPE,
        {
          input: {
            type: "movie",
            tmdbId: "276",
            requestedBy: "user@example.com",
          },
        },
      ),
    ).resolves.toStrictEqual({
      data: null,
      errors: [{ path: "requestItemForManualScrape", code: "UNAUTHORIZED" }],
    });
  });
});
