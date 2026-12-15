import { DataSourceMap } from "@repo/util-plugin-sdk";

import { randomUUID } from "node:crypto";
import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import { checkCachedReleases } from "./check-cached-releases.ts";

import type { ValidPluginMap } from "#types/plugins.ts";
import type { RivenPlugin } from "@repo/util-plugin-sdk";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";

const cachedHash = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";
const uncachedHash = "0000000000000000000000000000000000000000";

const it = baseIt.extend("downloaderPlugins", async () => {
  const { plugin: testPlugin } = await import("@repo/plugin-test");

  // A downloader that can check its cache, without providers to choose from
  const downloader: RivenPlugin = {
    ...testPlugin,
    hooks: {
      "riven.media-item.download.cache-check-requested":
        vi.fn<() => Promise<Record<string, DebridFile[]>>>(),
    },
  };

  const plugins: ValidPluginMap = new Map([
    [
      downloader.name,
      { config: downloader, dataSources: new DataSourceMap(), status: "valid" },
    ],
  ]);

  return plugins;
});

it("returns the files of the releases a downloader has cached", async ({
  createPluginWorker,
  downloaderPlugins,
}) => {
  const files = [
    { name: "a.mkv", path: "/a.mkv", size: 1000 },
    { name: "b.mkv", path: "/b.mkv", size: 234 },
  ] satisfies DebridFile[];

  createPluginWorker(
    "riven.media-item.download.cache-check-requested",
    "@repo/plugin-test",
    vi.fn().mockResolvedValue({ [cachedHash]: files, [uncachedHash]: [] }),
  );

  await expect(
    checkCachedReleases(
      [cachedHash, uncachedHash],
      downloaderPlugins,
      randomUUID(),
    ),
  ).resolves.toStrictEqual(new Map([[cachedHash, files]]));
});

it("returns null when no downloader can check its cache", async () => {
  await expect(
    checkCachedReleases([cachedHash], new Map(), randomUUID()),
  ).resolves.toBeNull();
});

it("returns null when the only downloader fails to answer", async ({
  createPluginWorker,
  downloaderPlugins,
}) => {
  createPluginWorker(
    "riven.media-item.download.cache-check-requested",
    "@repo/plugin-test",
    vi.fn().mockRejectedValue(new Error("Service unavailable")),
  );

  await expect(
    checkCachedReleases([cachedHash], downloaderPlugins, randomUUID()),
  ).resolves.toBeNull();
});

it("asks nothing when there are no releases", async ({ downloaderPlugins }) => {
  await expect(
    checkCachedReleases([], downloaderPlugins, randomUUID()),
  ).resolves.toStrictEqual(new Map());
});
