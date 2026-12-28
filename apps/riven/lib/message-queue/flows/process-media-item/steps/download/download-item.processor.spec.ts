import { Movie, Show } from "@repo/util-plugin-sdk/dto/entities";

import { UnrecoverableError } from "bullmq";
import { Settings } from "luxon";
import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { pubSub } from "#graphql/pubsub.ts";

import { downloadItemProcessor } from "./download-item.processor.ts";

import type { MainRunnerMachineIntake } from "#state-machines/main-runner/index.ts";

const it = baseIt
  .extend("spyOnSettingsNow", () => () => vi.spyOn(Settings, "now"))
  .extend(
    "createFindValidTorrentResult",
    () => (infoHash: string, matchedMediaItemId: string) => ({
      result: {
        torrentId: "1234",
        infoHash,
        provider: null,
        files: [
          {
            name: "Test Movie 2024 1080p.mkv",
            path: "/Test Movie 2024 1080p.mkv",
            size: 1024,
            link: "http://example.com/download",
            matchedMediaItemId,
            isCachedFile: false,
          },
        ],
      },
      plugin: "@repo/plugin-test",
    }),
  );

it('sends a "riven.media-item.download.success" event with the updated item and duration from request to download if the download result is valid', async ({
  spyOnSettingsNow,
  scrapedMovieContext: { scrapedMovie },
  createMockJob,
  mockSentryScope,
  services,
  createMockJobChildKey,
}) => {
  spyOnSettingsNow().mockReturnValue(10_000);

  const [{ infoHash: streamInfoHash } = {}] = await scrapedMovie.streams.load();

  const job = await createMockJob({ id: scrapedMovie.id }, { timestamp: 1000 });

  expect.assert(streamInfoHash);

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]: {
      result: {
        torrentId: "1234",
        infoHash: streamInfoHash,
        provider: null,
        files: [
          {
            name: "Test Movie 2024 1080p.mkv",
            path: "/Test Movie 2024 1080p.mkv",
            size: 1024,
            link: "http://example.com/download",
            matchedMediaItemId: scrapedMovie.id,
            isCachedFile: false,
          },
        ],
      },
      plugin: "@repo/plugin-test",
    },
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    {
      job,
      scope: mockSentryScope,
    },
    {
      sendEvent,
      services,
      plugins: new Map(),
    },
  );

  expect(sendEvent).toHaveBeenCalledWith({
    type: "riven.media-item.download.success",
    item: expect.any(Movie),
    durationMs: 9000,
    downloader: "@repo/plugin-test",
    provider: null,
  });
});

it('sends a "riven.media-item.download.partial-success" event with the updated item if the download result is valid but does not contain all episodes', async ({
  createMockJob,
  scrapedShowContext: { scrapedShow },
  mockSentryScope,
  services,
  createMockJobChildKey,
}) => {
  const episodes = await scrapedShow.getEpisodes();

  expect.assert(episodes[0]);
  expect.assert(episodes[1]);

  const [{ infoHash: streamInfoHash } = {}] = await scrapedShow.streams.load();

  expect.assert(streamInfoHash);

  const job = await createMockJob({ id: scrapedShow.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]: {
      result: {
        torrentId: "1234",
        infoHash: streamInfoHash,
        provider: null,
        files: [
          {
            name: "Test Show S01E01 2024 1080p.mkv",
            path: "/Test Show S01E01 2024 1080p.mkv",
            size: 1024,
            link: "http://example.com/download",
            matchedMediaItemId: episodes[0].id,
            isCachedFile: false,
          },
          {
            name: "Test Show S01E02 2024 1080p.mkv",
            path: "/Test Show S01E02 2024 1080p.mkv",
            size: 1024,
            link: "http://example.com/download",
            matchedMediaItemId: episodes[1].id,
            isCachedFile: false,
          },
        ],
      },
      plugin: "@repo/plugin-test",
    },
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    {
      job,
      scope: mockSentryScope,
    },
    {
      sendEvent,
      services,
      plugins: new Map(),
    },
  );

  expect(sendEvent).toHaveBeenCalledWith({
    type: "riven.media-item.download.partial-success",
    item: expect.any(Show),
    downloader: "@repo/plugin-test",
  });
});

it('sends a "riven.media-item.download.error" event if no valid torrent is found', async ({
  createMockJob,
  scrapedMovieContext: { scrapedMovie },
  mockSentryScope,
  services,
}) => {
  const job = await createMockJob({ id: scrapedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({});

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    {
      job,
      scope: mockSentryScope,
    },
    {
      sendEvent,
      services,
      plugins: new Map(),
    },
  ).catch(() => undefined);

  expect(sendEvent).toHaveBeenCalledWith({
    type: "riven.media-item.download.error",
    item: expect.any(Movie),
    error: expect.any(Error),
  });
});

it("settles a release replacement with the release downloaded", async ({
  createFindValidTorrentResult,
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  scrapedMovieContext: { scrapedMovie },
  services,
}) => {
  const [{ infoHash: streamInfoHash } = {}] = await scrapedMovie.streams.load();

  expect.assert(streamInfoHash);

  const settleReleaseReplacements = vi.spyOn(
    services.streamService,
    "settleReleaseReplacements",
  );

  const job = await createMockJob({ id: scrapedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(streamInfoHash, scrapedMovie.id),
  });

  await downloadItemProcessor(
    {
      job,
      scope: mockSentryScope,
    },
    {
      sendEvent: vi.fn<MainRunnerMachineIntake>(),
      services,
      plugins: new Map(),
    },
  );

  expect(settleReleaseReplacements).toHaveBeenCalledExactlyOnceWith(
    scrapedMovie.id,
    streamInfoHash,
  );
});

it('sends a "riven.media-item.files.replaced" event when a file takes the place of one under another name', async ({
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
  createFindValidTorrentResult,
  createMockJob,
  createMockJobChildKey,
  em,
  mockSentryScope,
  services,
  spyOnSettingsNow,
}) => {
  expect.assert(stream);

  const movie = await em.findOneOrFail(Movie, completedMovie.id);
  const [mediaEntry] = await movie.filesystemEntries.loadItems();

  expect.assert(mediaEntry);

  const path = `/movies/${mediaEntry.path}`;

  expect(path).toMatch(/\.mkv$/u);

  // The file the movie has is an MP4, and the one it gets is an MKV
  mediaEntry.path = mediaEntry.path.replace(/\.mkv$/u, ".mp4");

  await em.flush();

  // Riven gets another release for it
  movie.activeStream = null;

  movie.filesystemEntries.removeAll();

  await em.flush();

  expect(movie.state).toBe("scraped");

  const job = await createMockJob({ id: completedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(stream.infoHash, completedMovie.id),
  });

  spyOnSettingsNow().mockReturnValue(10_000);

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    { job, scope: mockSentryScope },
    { sendEvent, services, plugins: new Map() },
  );

  expect(sendEvent).toHaveBeenCalledTimes(2);
  expect(sendEvent).toHaveBeenCalledWith({
    type: "riven.media-item.files.replaced",
    item: expect.objectContaining({ id: completedMovie.id }),
    files: [{ previousPath: path.replace(/\.mkv$/u, ".mp4"), path }],
    replacedAt: 10_000,
  });
  expect(sendEvent).toHaveBeenCalledWith(
    expect.objectContaining({ type: "riven.media-item.download.success" }),
  );
});

it('doesn\'t send a "riven.media-item.files.replaced" event for a first download', async ({
  createFindValidTorrentResult,
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  scrapedMovieContext: { scrapedMovie },
  services,
}) => {
  const [{ infoHash: streamInfoHash } = {}] = await scrapedMovie.streams.load();

  expect.assert(streamInfoHash);

  const job = await createMockJob({ id: scrapedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(streamInfoHash, scrapedMovie.id),
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    { job, scope: mockSentryScope },
    { sendEvent, services, plugins: new Map() },
  );

  expect(sendEvent).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ type: "riven.media-item.download.success" }),
  );
});

it("settles a release replacement with no release when no valid torrent is found", async ({
  createMockJob,
  mockSentryScope,
  scrapedMovieContext: { scrapedMovie },
  services,
}) => {
  const settleReleaseReplacements = vi.spyOn(
    services.streamService,
    "settleReleaseReplacements",
  );

  const job = await createMockJob({ id: scrapedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({});

  await downloadItemProcessor(
    {
      job,
      scope: mockSentryScope,
    },
    {
      sendEvent: vi.fn<MainRunnerMachineIntake>(),
      services,
      plugins: new Map(),
    },
  ).catch(() => undefined);

  expect(settleReleaseReplacements).toHaveBeenCalledExactlyOnceWith(
    scrapedMovie.id,
    null,
  );
});

it("sends the download error event and fails permanently when the results cannot be persisted", async ({
  createFindValidTorrentResult,
  completedMovieContext: {
    completedMovie,
    streams: [stream],
  },
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  services,
}) => {
  expect.assert(stream);

  const job = await createMockJob({ id: completedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(stream.infoHash, completedMovie.id),
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await expect(
    downloadItemProcessor(
      { job, scope: mockSentryScope },
      { sendEvent, services, plugins: new Map() },
    ),
  ).rejects.toThrow(
    new UnrecoverableError(
      `Failed to persist download results for ${completedMovie.fullTitle}: `,
    ).message,
  );

  expect(sendEvent).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: "riven.media-item.download.error.incorrect-state",
      item: expect.objectContaining({ id: completedMovie.id }),
    }),
  );
});

it("rethrows unexpected errors whilst persisting the results", async ({
  createFindValidTorrentResult,
  scrapedMovieContext: { scrapedMovie },
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  services,
}) => {
  const job = await createMockJob({ id: scrapedMovie.id });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(
        "0000000000000000000000000000000000000000",
        scrapedMovie.id,
      ),
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();
  const rejection = downloadItemProcessor(
    { job, scope: mockSentryScope },
    { sendEvent, services, plugins: new Map() },
  );

  await expect(rejection).rejects.toThrow(
    `No media item found with ID ${scrapedMovie.id} and stream info hash 0000000000000000000000000000000000000000`,
  );
  await expect(rejection).rejects.not.toBeInstanceOf(UnrecoverableError);

  expect(sendEvent).not.toHaveBeenCalled();
});

it("leaves the item as it was, and says why, when no downloader can get a release picked by hand", async ({
  createMockJob,
  createMockJobChildKey,
  scrapedShowContext: { scrapedShow },
  mockSentryScope,
  services,
}) => {
  const job = await createMockJob({
    id: scrapedShow.id,
    isManualScrape: true as const,
  });

  const failureReason = "The release isn't cached on TorBox.";

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]: {
      failureReason,
    },
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await expect(
    downloadItemProcessor(
      { job, scope: mockSentryScope },
      { sendEvent, services, plugins: new Map() },
    ),
  ).rejects.toThrow(new UnrecoverableError(failureReason));

  // The error event would have Riven get the show's episodes one by one
  expect(sendEvent).not.toHaveBeenCalled();
});

it("passes on what went wrong when the search for a release picked by hand breaks down", async ({
  createMockJob,
  createMockJobChildKey,
  scrapedMovieContext: { scrapedMovie },
  mockSentryScope,
  services,
}) => {
  const job = await createMockJob({
    id: scrapedMovie.id,
    isManualScrape: true as const,
  });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({});
  vi.spyOn(job, "getIgnoredChildrenFailures").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      "Connection terminated unexpectedly",
  });

  await expect(
    downloadItemProcessor(
      { job, scope: mockSentryScope },
      {
        sendEvent: vi.fn<MainRunnerMachineIntake>(),
        services,
        plugins: new Map(),
      },
    ),
  ).rejects.toThrow(
    new UnrecoverableError("Connection terminated unexpectedly"),
  );
});

it("tells the item's page to refresh once a release picked by hand is downloaded", async ({
  createFindValidTorrentResult,
  completedMovieContext: {
    completedMovie,
    streams: [, pickedStream],
  },
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  services,
}) => {
  expect.assert(pickedStream);

  const publish = vi.spyOn(pubSub, "publish");
  const job = await createMockJob({
    id: completedMovie.id,
    isManualScrape: true as const,
  });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(pickedStream.infoHash, completedMovie.id),
  });

  await downloadItemProcessor(
    { job, scope: mockSentryScope },
    {
      sendEvent: vi.fn<MainRunnerMachineIntake>(),
      services,
      plugins: new Map(),
    },
  );

  const itemRequest = await completedMovie.itemRequest.loadOrFail();

  expect(publish).toHaveBeenCalledWith(
    "ITEM_REQUEST_CHANGED",
    expect.stringMatching(/^(?:tmdb|tvdb|imdb):/u),
    itemRequest.id,
  );
});

it("replaces a completed movie's files with those of a release picked by hand", async ({
  createFindValidTorrentResult,
  completedMovieContext: {
    completedMovie,
    streams: [, pickedStream],
  },
  createMockJob,
  createMockJobChildKey,
  mockSentryScope,
  services,
}) => {
  expect.assert(pickedStream);

  const job = await createMockJob({
    id: completedMovie.id,
    isManualScrape: true as const,
  });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(pickedStream.infoHash, completedMovie.id),
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    { job, scope: mockSentryScope },
    { sendEvent, services, plugins: new Map() },
  );

  expect(sendEvent).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: "riven.media-item.download.success",
      item: expect.objectContaining({ id: completedMovie.id }),
    }),
  );
});

it("tells which file a release picked by hand replaced", async ({
  createFindValidTorrentResult,
  completedMovieContext: {
    completedMovie,
    streams: [, pickedStream],
  },
  createMockJob,
  createMockJobChildKey,
  em,
  mockSentryScope,
  services,
}) => {
  expect.assert(pickedStream);

  const movie = await em.findOneOrFail(Movie, completedMovie.id);
  const [mediaEntry] = await movie.filesystemEntries.loadItems();

  expect.assert(mediaEntry);

  const path = `/movies/${mediaEntry.path}`;

  mediaEntry.path = mediaEntry.path.replace(/\.mkv$/u, ".avi");

  await em.flush();

  const job = await createMockJob({
    id: completedMovie.id,
    isManualScrape: true as const,
  });

  vi.spyOn(job, "getChildrenValues").mockResolvedValue({
    [createMockJobChildKey("download-item.find-valid-torrent")]:
      createFindValidTorrentResult(pickedStream.infoHash, completedMovie.id),
  });

  const sendEvent = vi.fn<MainRunnerMachineIntake>();

  await downloadItemProcessor(
    { job, scope: mockSentryScope },
    { sendEvent, services, plugins: new Map() },
  );

  expect(sendEvent).toHaveBeenCalledWith({
    type: "riven.media-item.files.replaced",
    item: expect.objectContaining({ id: completedMovie.id }),
    files: [{ previousPath: path.replace(/\.mkv$/u, ".avi"), path }],
    replacedAt: expect.any(Number),
  });
});
