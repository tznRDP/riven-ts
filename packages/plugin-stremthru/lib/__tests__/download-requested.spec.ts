import { HttpResponse, http } from "msw/http";
import { setTimeout } from "node:timers/promises";
import { expect, vi } from "vitest";

import { it as baseIt } from "./stremthru.test-context.ts";

import type { AddTorrentResponse } from "../schemas/add-torrent-response.schema.ts";
import type { ErrorResponse } from "../schemas/error-response.schema.ts";

// The waits between tries at adding a torrent
vi.mock(import("node:timers/promises"), async (importOriginal) => {
  const originalModule = await importOriginal();

  return {
    ...originalModule,
    setTimeout: vi.fn<() => Promise<never>>(),
  };
});

const it = baseIt.extend("files", () => [
  {
    name: "movie.mkv",
    path: "/movie/movie.mkv",
    size: 1000,
    link: "https://cdn/movie.mkv",
  },
]);

const INFO_HASH = "a".repeat(40);

it("adds the torrent to the store and returns its files", async ({
  files,
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  server.use(
    http.post("**/v0/store/torz", async ({ request }) => {
      const body = (await request.json()) as { link?: unknown } | null;

      if (
        request.headers.get("x-stremthru-store-name") !== "realdebrid" ||
        request.headers.get("x-stremthru-store-authorization") !==
          "Bearer test-realdebrid-api-key"
      ) {
        return HttpResponse.json(null, { status: 401 });
      }

      if (body?.link !== INFO_HASH) {
        return HttpResponse.json(null, { status: 400 });
      }

      return HttpResponse.json<AddTorrentResponse>({
        data: { id: "torrent-id", files, status: "downloaded" },
      });
    }),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toStrictEqual({
    success: true,
    data: { torrentId: "torrent-id", files },
  });
});

it.for(["queued", "downloading", "failed"] as const)(
  "removes a torrent that is %s instead of downloading it",
  async (status, { server, plugin, settings, logger, dataSourceMap }) => {
    const downloadRequestedHook =
      plugin.hooks["riven.media-item.download.requested"];

    expect.assert(downloadRequestedHook);

    const removedTorrents: string[] = [];

    server.use(
      http.post("**/v0/store/torz", () =>
        HttpResponse.json<AddTorrentResponse>({
          data: { id: "torrent-id", files: [], status },
        }),
      ),
      http.delete("**/v0/store/torz/:id", ({ params }) => {
        removedTorrents.push(String(params["id"]));

        return HttpResponse.json({ data: { id: "torrent-id" } });
      }),
    );

    await expect(
      downloadRequestedHook({
        dataSources: dataSourceMap,
        event: { infoHash: INFO_HASH, provider: "realdebrid" },
        logger,
        settings,
      }),
    ).resolves.toStrictEqual({
      success: false,
      statusCode: 202,
      reason: `${INFO_HASH} was in the ${status} state on realdebrid; the torrent will not be downloaded.`,
    });

    expect(removedTorrents).toStrictEqual(["torrent-id"]);
  },
);

it("still rejects the torrent when it cannot be removed", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  server.use(
    http.post("**/v0/store/torz", () =>
      HttpResponse.json<AddTorrentResponse>({
        data: { id: "torrent-id", files: [], status: "queued" },
      }),
    ),
    http.delete("**/v0/store/torz/:id", () =>
      HttpResponse.json(null, { status: 500 }),
    ),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toMatchObject({ success: false, statusCode: 202 });
});

const notFoundResponse = () =>
  HttpResponse.json<ErrorResponse>(
    { error: { code: "NOT_FOUND", message: "Torrent not found." } },
    { status: 404 },
  );

it("adds a torrent the store can't find again a little later", async ({
  files,
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  vi.mocked(setTimeout).mockClear();

  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  server.use(
    http.post("**/v0/store/torz", notFoundResponse, { once: true }),
    http.post("**/v0/store/torz", () =>
      HttpResponse.json<AddTorrentResponse>({
        data: { id: "torrent-id", files, status: "downloaded" },
      }),
    ),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toStrictEqual({
    success: true,
    data: { torrentId: "torrent-id", files },
  });

  expect(vi.mocked(setTimeout).mock.calls).toStrictEqual([[3000]]);
});

it("gives up on a torrent the store can't find on any of three tries, and says why", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  vi.mocked(setTimeout).mockClear();

  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  let requestCount = 0;

  server.use(
    http.post("**/v0/store/torz", () => {
      requestCount += 1;

      return notFoundResponse();
    }),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toStrictEqual({
    success: false,
    statusCode: 404,
    reason: "Torrent not found.",
  });

  expect(requestCount).toBe(3);
  expect(vi.mocked(setTimeout).mock.calls).toStrictEqual([[3000], [7000]]);
});

it("doesn't try again when the store refuses a torrent, and says why", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  vi.mocked(setTimeout).mockClear();

  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  let requestCount = 0;

  server.use(
    http.post("**/v0/store/torz", () => {
      requestCount += 1;

      // Without a message, the code says why
      return HttpResponse.json(
        { error: { code: "STORE_LIMIT_EXCEEDED", message: "" } },
        { status: 403 },
      );
    }),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toStrictEqual({
    success: false,
    statusCode: 403,
    reason: "STORE_LIMIT_EXCEEDED",
  });

  expect(requestCount).toBe(1);
  expect(setTimeout).not.toHaveBeenCalled();
});

it("returns the status code of an HTTP error from the store", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  server.use(
    http.post("**/v0/store/torz", () =>
      HttpResponse.json(null, { status: 503 }),
    ),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).resolves.toStrictEqual({ success: false, statusCode: 503 });
});

it("rejects when the store returns no torrent", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  server.use(
    http.post("**/v0/store/torz", () =>
      HttpResponse.json<AddTorrentResponse>({ data: null }),
    ),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "realdebrid" },
      logger,
      settings,
    }),
  ).rejects.toThrow(`No data returned from realdebrid for ${INFO_HASH}`);
});

it("rejects stores without an API key without sending a request", async ({
  server,
  plugin,
  settings,
  logger,
  dataSourceMap,
}) => {
  const downloadRequestedHook =
    plugin.hooks["riven.media-item.download.requested"];

  expect.assert(downloadRequestedHook);

  let requestCount = 0;

  server.use(
    http.post("**/v0/store/torz", () => {
      requestCount += 1;

      return HttpResponse.json(null, { status: 500 });
    }),
  );

  await expect(
    downloadRequestedHook({
      dataSources: dataSourceMap,
      event: { infoHash: INFO_HASH, provider: "torbox" },
      logger,
      settings,
    }),
  ).rejects.toThrow("Missing API key for torbox");

  expect(requestCount).toBe(0);
});
