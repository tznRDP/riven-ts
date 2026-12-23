import { DataSourceMap } from "@repo/util-plugin-sdk";
import {
  BlacklistedStream,
  MediaItem,
} from "@repo/util-plugin-sdk/dto/entities";
import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

import { NotFoundError } from "@mikro-orm/core";
import { DateTime } from "luxon";
import { describe, expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { ProcessMediaItemFlow } from "#message-queue/flows/process-media-item/process-media-item.schema.ts";
import { flow } from "#message-queue/flows/producer.ts";
import { runSingleJob } from "#message-queue/utilities/run-single-job.ts";
import { redisCache } from "#utilities/redis-cache.ts";

import { enqueueRequestStreamLink } from "./enqueue-request-stream-link.ts";
import { requestStreamLinkProcessor } from "./request-stream-link.processor.ts";
import { RequestStreamLinkFlow } from "./request-stream-link.schema.ts";

import type { RivenPlugin } from "@repo/util-plugin-sdk";
import type { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";
import type { MediaItemStreamLinkRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.stream-link-requested.event";
import type { Processor } from "bullmq";

type CacheCheckHook = NonNullable<
  RivenPlugin["hooks"]["riven.media-item.download.cache-check-requested"]
>;

const it = baseIt
  .extend("spyOnAddBulk", () => () => vi.spyOn(flow, "addBulk"))
  .extend(
    "addCacheCheckingDownloader",
    ({ mockFlowProcessorContext: { plugins } }) =>
      async (pluginName: string) => {
        const { plugin: testPlugin } = await import("@repo/plugin-test");
        const name = Symbol.for(pluginName);

        plugins.set(name, {
          status: "valid",
          dataSources: new DataSourceMap(),
          config: {
            ...testPlugin,
            name,
            hooks: {
              ...testPlugin.hooks,
              // The check runs as a plugin job, which each test's plugin worker answers
              "riven.media-item.download.cache-check-requested":
                vi.fn<CacheCheckHook>(),
            },
          },
        });
      },
  );

it.beforeEach(({ createFlowWorker, mockFlowProcessorContext: { plugins } }) => {
  createFlowWorker(RequestStreamLinkFlow, requestStreamLinkProcessor, plugins);
});

it("returns the cached stream link for the media entry if one already exists", async ({
  completedMovieContext: { completedMovie },
  services: { streamService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  await streamService.saveStreamLink(
    mediaEntry.id,
    "https://example.com/stream-link",
    60,
  );

  expect.assert(mediaEntry);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  const cachedLink = await streamService.getStreamLink(mediaEntry.id);

  expect(cachedLink).toBe("https://example.com/stream-link");
});

it("does not request a new stream link if the media entry has a pre-existing permalink", async ({
  em,
  createPluginWorker,
  completedMovieContext: { completedMovie },
  services: { streamService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  mediaEntry.streamPermalink = "https://example.com/existing-permalink";

  await em.persist(mediaEntry).flush();

  const streamLinkRequestedMock = vi
    .fn<() => Promise<MediaItemStreamLinkRequestedResponse>>()
    .mockResolvedValue({
      success: true,
      data: {
        link: "https://example.com/stream-link",
        isPermalink: true,
      },
    });

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    streamLinkRequestedMock,
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        state: "healthy",
        statusCode: 200,
      }),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  expect.assert(job.id);

  await runSingleJob(job);

  const { children } = await flow.getFlow({
    id: job.id,
    queueName: job.queueName,
  });

  expect(children).not.toStrictEqual(
    expect.arrayContaining([
      {
        job: expect.objectContaining({
          queueQualifiedName: expect.stringContaining(
            "riven.media-item.stream-link.requested",
          ),
        }),
      },
    ]),
  );

  const cachedLink = await streamService.getStreamLink(mediaEntry.id);

  expect(cachedLink).toBe("https://example.com/existing-permalink");
});

it("saves the stream link to the media entry after receiving a healthy permalink", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaEntryService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      success: true,
      data: {
        link: "https://example.com/stream-link",
        isPermalink: true,
      },
    }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      state: "healthy",
      statusCode: 200,
    }),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  const { streamPermalink } = await mediaEntryService.getMediaEntryById(
    mediaEntry.id,
    { fields: ["streamPermalink"] },
  );

  expect(streamPermalink).toBe("https://example.com/stream-link");
});

it("saves the stream link to the cache after receiving a healthy link", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { streamService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: true,
        data: {
          link: "https://example.com/stream-link",
          isPermalink: true,
        },
      }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        state: "healthy",
        statusCode: 200,
      }),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  const cachedLink = await streamService.getStreamLink(mediaEntry.id);

  expect(cachedLink).toBe("https://example.com/stream-link");
});

it("does not save the stream link to the media entry after receiving a healthy non-permalink", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaEntryService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: true,
        data: {
          link: "https://example.com/stream-link",
          isPermalink: false,
          expiresAt: DateTime.utc().plus({ hours: 3 }).toISO(),
        },
      }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        state: "healthy",
        statusCode: 200,
      }),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  const { streamPermalink } = await mediaEntryService.getMediaEntryById(
    mediaEntry.id,
    { fields: ["streamPermalink"] },
  );

  expect(streamPermalink).toBeNull();
});

it("blacklists the stream if the stream link response indicates a dead link", async ({
  em,
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaItemService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      success: false,
      statusCode: StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS,
    }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(/dead torrent detected/iu);

  await expect(
    em.findOneOrFail(BlacklistedStream, {
      stream: activeStream.infoHash,
      mediaItem: completedMovie,
      provider: mediaEntry.provider,
      plugin: mediaEntry.plugin,
    }),
  ).resolves.toBeInstanceOf(BlacklistedStream);

  const updatedMediaItem = await mediaItemService.getMediaItemById(
    completedMovie.id,
    { populate: ["blacklistedStreams"] },
  );

  expect(updatedMediaItem.blacklistedStreams).toHaveLength(1);
});

it("blacklists the stream if the health check response indicates a dead link", async ({
  em,
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaItemService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      success: true,
      data: {
        link: "https://example.com/stream-link",
        isPermalink: true,
      },
    }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      state: "dead",
      statusCode: StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS,
    }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(/dead torrent detected/iu);

  await expect(
    em.findOneOrFail(BlacklistedStream, {
      stream: activeStream.infoHash,
      mediaItem: completedMovie,
      provider: mediaEntry.provider,
      plugin: mediaEntry.plugin,
    }),
  ).resolves.toBeInstanceOf(BlacklistedStream);

  const updatedMediaItem = await mediaItemService.getMediaItemById(
    completedMovie.id,
    { populate: ["blacklistedStreams"] },
  );

  expect(updatedMediaItem.blacklistedStreams).toHaveLength(1);
});

it("attempts to refresh the link if the health check response indicates an expired link", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaEntryService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi
      .fn()
      .mockResolvedValueOnce({
        success: true,
        data: {
          link: "https://example.com/expired-link",
          isPermalink: true,
        },
      })
      .mockResolvedValue({
        success: true,
        data: {
          link: "https://example.com/refreshed-link",
          isPermalink: true,
        },
      }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    vi
      .fn()
      .mockResolvedValueOnce({
        state: "expired",
        statusCode: StatusCodes.BAD_REQUEST,
      })
      .mockResolvedValue({
        state: "healthy",
        statusCode: StatusCodes.OK,
      }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  const { streamPermalink } = await mediaEntryService.getMediaEntryById(
    mediaEntry.id,
    { fields: ["streamPermalink"] },
  );

  expect(streamPermalink).toBe("https://example.com/refreshed-link");
});

it("surfaces the child failure reason when the health check job throws", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      success: true,
      data: {
        link: "https://example.com/stream-link",
        isPermalink: true,
      },
    }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    vi.fn().mockRejectedValue(new Error("simulated health check failure")),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  const runPromise = runSingleJob(job);

  await expect(runPromise).rejects.toThrow(/simulated health check failure/iu);
  await expect(runPromise).rejects.not.toThrow(
    /expected object, received undefined/iu,
  );
});

it("adds the release again, without blacklisting it, when the link keeps expiring", async ({
  em,
  completedMovieContext: { completedMovie },
  createPluginWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  await em
    .persist(Object.assign(mediaEntry, { providerDownloadId: "lost-torrent" }))
    .flush();

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      success: true,
      data: {
        link: "https://example.com/stream-link",
        isPermalink: true,
      },
    }),
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    vi.fn().mockResolvedValue({
      state: "expired",
      statusCode: StatusCodes.FORBIDDEN,
    }),
  );

  const downloadRequested = vi.fn<Processor>().mockResolvedValue({
    success: true,
    data: {
      torrentId: "added-again",
      files: [
        {
          name: mediaEntry.originalFilename,
          path: `/${mediaEntry.originalFilename}`,
          size: mediaEntry.fileSize,
          link: "https://example.com/fresh-link",
        },
      ],
    },
  });

  createPluginWorker(
    "riven.media-item.download.requested",
    mediaEntry.plugin,
    downloadRequested,
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(
    `Plugin failed to generate stream link for ${mediaEntry.path} with status code 403, even after adding its release again`,
  );

  expect(downloadRequested).toHaveBeenCalledOnce();

  await expect(
    em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
  ).resolves.toBeNull();
});

it("deletes the media entry if the stream link response indicates a dead link", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaEntryService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: false,
        statusCode: StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS,
      }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(/dead torrent detected/iu);

  await expect(async () =>
    mediaEntryService.getMediaEntryById(mediaEntry.id, {
      fields: ["streamPermalink"],
    }),
  ).rejects.toThrow(NotFoundError);
});

it("does not blacklist the stream if the stream link response indicates a non-fatal error", async ({
  em,
  completedMovieContext: { completedMovie },
  createPluginWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: false,
        statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
      }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(
    /plugin failed to generate stream link/iu,
  );

  const blacklistedStream = await em.findOne(BlacklistedStream, {
    stream: activeStream.infoHash,
  });

  expect(blacklistedStream).toBeNull();
});

it("adds a job to reprocess the movie if the item is a movie and its torrent is dead", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
  createFlowWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  const mockProcessMediaItemProcessor = vi.fn<Processor>();

  createFlowWorker(ProcessMediaItemFlow, mockProcessMediaItemProcessor);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: false,
        statusCode: StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS,
      }),
  );

  const { activeStream } = completedMovie;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(/dead torrent detected/iu);

  expect(mockProcessMediaItemProcessor).toHaveBeenCalledOnce();
});

it("adds a job to reprocess the lowest common denominator in the item's hierarchy if the item is show-like and its torrent is dead", async ({
  spyOnAddBulk,
  completedShowContext: { completedShow },
  createPluginWorker,
  createFlowWorker,
}) => {
  const [mediaEntry] = await completedShow.getMediaEntries();

  expect.assert(mediaEntry);

  const mockProcessMediaItemProcessor = vi.fn<Processor>();

  const flowAddSpy = spyOnAddBulk();

  createFlowWorker(ProcessMediaItemFlow, mockProcessMediaItemProcessor);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    async () =>
      Promise.resolve({
        success: false,
        statusCode: StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS,
      }),
  );

  const { activeStream } = completedShow;

  expect.assert(activeStream);

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(/dead torrent detected/iu);

  expect(flowAddSpy).toHaveBeenCalledWith([
    expect.objectContaining({
      data: expect.objectContaining({
        isRootItem: true,
        mediaItem: expect.objectContaining({
          id: completedShow.id,
        }),
        step: "scrape",
      }),
      queueName: "process-media-item",
    }),
  ]);
});

it("replaces an expired permalink with a newly requested link", async ({
  em,
  completedMovieContext: { completedMovie },
  createPluginWorker,
  services: { mediaEntryService },
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  mediaEntry.streamPermalink = "https://example.com/expired-permalink";

  await em.persist(mediaEntry).flush();

  const streamLinkRequested = vi
    .fn<() => Promise<MediaItemStreamLinkRequestedResponse>>()
    .mockResolvedValue({
      success: true,
      data: { link: "https://example.com/refreshed-link", isPermalink: true },
    });
  const checkedLinks: string[] = [];

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    streamLinkRequested,
  );

  createPluginWorker(
    "riven.media-item.stream-link.health-check.requested",
    mediaEntry.plugin,
    async ({ data }: { data: { link: string } }) => {
      checkedLinks.push(data.link);

      return Promise.resolve(
        data.link === "https://example.com/expired-permalink"
          ? { state: "expired", statusCode: StatusCodes.BAD_REQUEST }
          : { state: "healthy", statusCode: StatusCodes.OK },
      );
    },
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await runSingleJob(job);

  expect(checkedLinks).toStrictEqual([
    "https://example.com/expired-permalink",
    "https://example.com/refreshed-link",
  ]);
  expect(streamLinkRequested).toHaveBeenCalledOnce();

  const { streamPermalink } = await mediaEntryService.getMediaEntryById(
    mediaEntry.id,
    { fields: ["streamPermalink"] },
  );

  expect(streamPermalink).toBe("https://example.com/refreshed-link");
});

it("surfaces the child failure reason when the stream link job throws", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi
      .fn<() => Promise<never>>()
      .mockRejectedValue(new Error("simulated debrid outage")),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(
    `Stream link plugin job failed for ${mediaEntry.path}: simulated debrid outage`,
  );
});

it("fails when the stream link job returns an invalid response", async ({
  completedMovieContext: { completedMovie },
  createPluginWorker,
}) => {
  const [mediaEntry] = await completedMovie.getMediaEntries();

  expect.assert(mediaEntry);

  createPluginWorker(
    "riven.media-item.stream-link.requested",
    mediaEntry.plugin,
    vi
      .fn<() => Promise<unknown>>()
      .mockResolvedValue({ success: true, data: { link: "not a url" } }),
  );

  const { job } = await enqueueRequestStreamLink({
    mediaEntryId: mediaEntry.id,
    mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
  });

  await expect(runSingleJob(job)).rejects.toThrow(
    `Failed to get response from plugin job for ${mediaEntry.path}:`,
  );
});

describe("when the debrid service can't make a link from the torrent riven saved", () => {
  const lostDownload = {
    providerDownloadId: "lost-torrent",
    downloadUrl: "https://example.com/lost-link",
  };

  const healthyLink = {
    success: true,
    data: {
      link: "https://example.com/stream-link",
      isPermalink: false,
      expiresAt: DateTime.utc().plus({ hours: 3 }).toISO(),
    },
  } satisfies MediaItemStreamLinkRequestedResponse;

  const serverError = {
    success: false,
    statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  } satisfies MediaItemStreamLinkRequestedResponse;

  it("adds the same release again, points the entry at it and retries", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
    services: { mediaEntryService },
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await em.persist(Object.assign(mediaEntry, lostDownload)).flush();

    const { activeStream } = completedMovie;

    expect.assert(activeStream);

    const streamLinkRequested = vi
      .fn<Processor>()
      .mockResolvedValueOnce(serverError)
      .mockResolvedValueOnce(healthyLink);

    const downloadRequested = vi.fn<Processor>().mockResolvedValue({
      success: true,
      data: {
        torrentId: "added-again",
        files: [
          {
            name: "sample.mkv",
            path: "/sample.mkv",
            size: 1024,
            link: "https://example.com/sample-link",
          },
          {
            name: mediaEntry.originalFilename,
            path: `/${mediaEntry.originalFilename}`,
            size: mediaEntry.fileSize,
            link: "https://example.com/fresh-link",
          },
        ],
      },
    });

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      streamLinkRequested,
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    createPluginWorker(
      "riven.media-item.stream-link.health-check.requested",
      mediaEntry.plugin,
      async () => Promise.resolve({ state: "healthy", statusCode: 200 }),
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).resolves.toBe(
      "https://example.com/stream-link",
    );

    expect(downloadRequested).toHaveBeenCalledOnce();
    expect(downloadRequested.mock.calls[0]?.[0].data).toStrictEqual(
      expect.objectContaining({
        infoHash: activeStream.infoHash,
        provider: mediaEntry.provider,
      }),
    );

    // The retry asks the plugin for the same entry, which now points at the release added again
    const [, [retryJob] = []] = streamLinkRequested.mock.calls;

    expect(streamLinkRequested).toHaveBeenCalledTimes(2);
    expect(retryJob?.data).toStrictEqual(
      expect.objectContaining({ item: mediaEntry.id }),
    );

    await expect(
      mediaEntryService.getMediaEntryById(mediaEntry.id),
    ).resolves.toMatchObject({
      providerDownloadId: "added-again",
      downloadUrl: "https://example.com/fresh-link",
    });

    await expect(
      em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
    ).resolves.toBeNull();
  });

  it.for([
    {
      how: "the downloader fails",
      addAgain: async () => Promise.reject(new Error("The downloader broke")),
      why: ": The downloader broke",
    },
    {
      how: "the debrid service refuses it",
      addAgain: async () =>
        Promise.resolve({
          success: false,
          statusCode: 404,
          reason: "Torrent not found.",
        }),
      why: " with status code 404 (Torrent not found.)",
    },
  ])(
    "leaves the entry as it was when the release can't be added again: $how",
    async (
      { addAgain, why },
      {
        em,
        completedMovieContext: { completedMovie },
        createPluginWorker,
        services: { mediaEntryService },
      },
    ) => {
      const [mediaEntry] = await completedMovie.getMediaEntries();

      expect.assert(mediaEntry);

      await em.persist(Object.assign(mediaEntry, lostDownload)).flush();

      const { activeStream } = completedMovie;

      expect.assert(activeStream);

      const streamLinkRequested = vi
        .fn<Processor>()
        .mockResolvedValue(serverError);

      createPluginWorker(
        "riven.media-item.stream-link.requested",
        mediaEntry.plugin,
        streamLinkRequested,
      );

      createPluginWorker(
        "riven.media-item.download.requested",
        mediaEntry.plugin,
        vi.fn<Processor>().mockImplementation(addAgain),
      );

      const { job } = await enqueueRequestStreamLink({
        mediaEntryId: mediaEntry.id,
        mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
      });

      await expect(runSingleJob(job)).rejects.toThrow(
        `Plugin failed to generate stream link for ${mediaEntry.path} with status code 500, and adding its release again failed${why}`,
      );

      expect(streamLinkRequested).toHaveBeenCalledOnce();

      await expect(
        mediaEntryService.getMediaEntryById(mediaEntry.id),
      ).resolves.toMatchObject(lostDownload);

      await expect(
        em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
      ).resolves.toBeNull();
    },
  );

  it("adds the release again only once when the link still fails", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await em.persist(Object.assign(mediaEntry, lostDownload)).flush();

    const streamLinkRequested = vi
      .fn<Processor>()
      .mockResolvedValue(serverError);

    const downloadRequested = vi.fn<Processor>().mockResolvedValue({
      success: true,
      data: {
        torrentId: "added-again",
        files: [
          {
            name: mediaEntry.originalFilename,
            path: `/${mediaEntry.originalFilename}`,
            size: mediaEntry.fileSize,
            link: "https://example.com/fresh-link",
          },
        ],
      },
    });

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      streamLinkRequested,
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Plugin failed to generate stream link for ${mediaEntry.path} with status code 500`,
    );

    expect(downloadRequested).toHaveBeenCalledOnce();
    expect(streamLinkRequested).toHaveBeenCalledTimes(2);
  });

  it("doesn't add the release again when the debrid service is rate limiting", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await em.persist(Object.assign(mediaEntry, lostDownload)).flush();

    const downloadRequested = vi.fn<Processor>();

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({
        success: false,
        statusCode: StatusCodes.TOO_MANY_REQUESTS,
      }),
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Plugin failed to generate stream link for ${mediaEntry.path} with status code 429`,
    );

    expect(downloadRequested).not.toHaveBeenCalled();
  });
});

describe("when the downloader can check whether the release is still cached", () => {
  const notFound = {
    success: false,
    statusCode: StatusCodes.NOT_FOUND,
  } satisfies MediaItemStreamLinkRequestedResponse;

  const healthyLink = {
    success: true,
    data: {
      link: "https://example.com/stream-link",
      isPermalink: false,
      expiresAt: DateTime.utc().plus({ hours: 3 }).toISO(),
    },
  } satisfies MediaItemStreamLinkRequestedResponse;

  const debridFileFor = (mediaEntry: MediaEntry) => ({
    name: mediaEntry.originalFilename,
    path: `/${mediaEntry.originalFilename}`,
    size: mediaEntry.fileSize,
  });

  const getReplacementNote = async (itemId: string) => {
    const note = await redisCache.get(`release-replacement:${itemId}`);

    return note === undefined ? note : (JSON.parse(note) as unknown);
  };

  it("adds the same release again when its debrid service still has it cached", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
    addCacheCheckingDownloader,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await em
      .persist(
        Object.assign(mediaEntry, { providerDownloadId: "lost-torrent" }),
      )
      .flush();

    await addCacheCheckingDownloader(mediaEntry.plugin);

    const { activeStream } = completedMovie;

    expect.assert(activeStream);

    const cacheCheckRequested = vi.fn<Processor>().mockResolvedValue({
      [activeStream.infoHash]: [debridFileFor(mediaEntry)],
    });

    const downloadRequested = vi.fn<Processor>().mockResolvedValue({
      success: true,
      data: {
        torrentId: "added-again",
        files: [
          {
            ...debridFileFor(mediaEntry),
            link: "https://example.com/fresh-link",
          },
        ],
      },
    });

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi
        .fn<Processor>()
        .mockResolvedValueOnce(notFound)
        .mockResolvedValueOnce(healthyLink),
    );

    createPluginWorker(
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      cacheCheckRequested,
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    createPluginWorker(
      "riven.media-item.stream-link.health-check.requested",
      mediaEntry.plugin,
      async () => Promise.resolve({ state: "healthy", statusCode: 200 }),
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).resolves.toBe(
      "https://example.com/stream-link",
    );

    expect(cacheCheckRequested).toHaveBeenCalledOnce();
    expect(cacheCheckRequested.mock.calls[0]?.[0].data).toStrictEqual(
      expect.objectContaining({
        infoHashes: [activeStream.infoHash],
        provider: mediaEntry.provider,
      }),
    );

    expect(downloadRequested).toHaveBeenCalledOnce();

    await expect(
      em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
    ).resolves.toBeNull();
  });

  it("has Riven pick another release, without blacklisting this one, when it isn't cached anymore", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
    addCacheCheckingDownloader,
    createFlowWorker,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await addCacheCheckingDownloader(mediaEntry.plugin);

    const { activeStream } = completedMovie;

    expect.assert(activeStream);

    const mockProcessMediaItemProcessor = vi.fn<Processor>();

    createFlowWorker(ProcessMediaItemFlow, mockProcessMediaItemProcessor);

    const downloadRequested = vi.fn<Processor>();

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue(notFound),
    );

    createPluginWorker(
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({}),
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    const {
      parsedData: { rawTitle: release },
    } = await activeStream.loadOrFail();
    const reason = `${release} isn't cached on ${mediaEntry.provider ?? mediaEntry.plugin} anymore`;

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Getting another release for /${mediaEntry.baseDirectory}/${mediaEntry.path}: ${reason}`,
    );

    expect(downloadRequested).not.toHaveBeenCalled();

    await vi.waitFor(() => {
      expect(mockProcessMediaItemProcessor).toHaveBeenCalledOnce();
    });

    await expect(
      em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
    ).resolves.toBeNull();

    await expect(
      em.fork().findOneOrFail(MediaItem, completedMovie.id),
    ).resolves.toMatchObject({ activeStream: null });

    await expect(getReplacementNote(completedMovie.id)).resolves.toStrictEqual({
      path: `/movies/${mediaEntry.path}`,
      release,
      reason,
      isFailureLogged: false,
    });
  });

  it("notes the replacement on the item Riven processes again, for a release a whole show uses", async ({
    spyOnAddBulk,
    completedShowContext: { completedShow },
    createPluginWorker,
    addCacheCheckingDownloader,
    createFlowWorker,
  }) => {
    const [mediaEntry] = await completedShow.getMediaEntries();

    expect.assert(mediaEntry);

    await addCacheCheckingDownloader(mediaEntry.plugin);

    const flowAddSpy = spyOnAddBulk();

    createFlowWorker(ProcessMediaItemFlow, vi.fn<Processor>());

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue(notFound),
    );

    createPluginWorker(
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({}),
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Getting another release for /${mediaEntry.baseDirectory}/${mediaEntry.path}`,
    );

    expect(flowAddSpy).toHaveBeenCalledWith([
      expect.objectContaining({
        data: expect.objectContaining({
          mediaItem: expect.objectContaining({ id: completedShow.id }),
          step: "scrape",
        }),
        queueName: "process-media-item",
      }),
    ]);

    await expect(getReplacementNote(completedShow.id)).resolves.toStrictEqual(
      expect.objectContaining({ path: `/shows/${mediaEntry.path}` }),
    );
  });

  it("has Riven pick another release when the health check finds the link dead and it isn't cached anymore", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
    addCacheCheckingDownloader,
    createFlowWorker,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await addCacheCheckingDownloader(mediaEntry.plugin);

    const { activeStream } = completedMovie;

    expect.assert(activeStream);

    createFlowWorker(ProcessMediaItemFlow, vi.fn<Processor>());

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue(healthyLink),
    );

    createPluginWorker(
      "riven.media-item.stream-link.health-check.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({
        state: "dead",
        statusCode: StatusCodes.NOT_FOUND,
      }),
    );

    createPluginWorker(
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({}),
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Getting another release for /${mediaEntry.baseDirectory}/${mediaEntry.path}`,
    );

    await expect(
      em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
    ).resolves.toBeNull();
  });

  it("fails as before, changing nothing, when checking the cache fails", async ({
    em,
    completedMovieContext: { completedMovie },
    createPluginWorker,
    addCacheCheckingDownloader,
  }) => {
    const [mediaEntry] = await completedMovie.getMediaEntries();

    expect.assert(mediaEntry);

    await addCacheCheckingDownloader(mediaEntry.plugin);

    const { activeStream } = completedMovie;

    expect.assert(activeStream);

    const downloadRequested = vi.fn<Processor>();

    createPluginWorker(
      "riven.media-item.stream-link.requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockResolvedValue({
        success: false,
        statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
      }),
    );

    createPluginWorker(
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      vi.fn<Processor>().mockRejectedValue(new Error("TorBox is down")),
    );

    createPluginWorker(
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      downloadRequested,
    );

    const { job } = await enqueueRequestStreamLink({
      mediaEntryId: mediaEntry.id,
      mediaItemTitle: mediaEntry.mediaItem.unwrap().fullTitle,
    });

    await expect(runSingleJob(job)).rejects.toThrow(
      `Plugin failed to generate stream link for ${mediaEntry.path} with status code 500, and checking whether its release is still cached failed: TorBox is down`,
    );

    expect(downloadRequested).not.toHaveBeenCalled();

    await expect(
      em.findOne(BlacklistedStream, { stream: activeStream.infoHash }),
    ).resolves.toBeNull();

    await expect(
      em.fork().findOneOrFail(MediaItem, completedMovie.id),
    ).resolves.toMatchObject({
      activeStream: expect.objectContaining({
        infoHash: activeStream.infoHash,
      }),
    });

    await expect(
      getReplacementNote(completedMovie.id),
    ).resolves.toBeUndefined();
  });
});
