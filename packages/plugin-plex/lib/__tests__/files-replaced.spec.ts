import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";
import { createMockMediaItem } from "@repo/util-plugin-testing/create-mock-media-item";
import { createMockPluginSettings } from "@repo/util-plugin-testing/create-mock-plugin-settings";

import { describe, expect } from "vitest";

import { PlexSettings } from "../plex-settings.schema.ts";
import { PlexLibrary } from "./plex-library.ts";
import { it as baseIt } from "./plex.test-context.ts";

const it = baseIt.extend("plex", ({ server }) => {
  const plex = new PlexLibrary();

  server.use(...plex.handlers);

  return plex;
});

const path = "/movies/Movie (2020) {tmdb-1}/Movie (2020) {tmdb-1}.mkv";
const previousPath = path.replace(/mkv$/u, "mp4");

const createEvent = () => ({
  item: createMockMediaItem([]),
  files: [{ previousPath, path }],
  // Long enough ago for a single look
  replacedAt: DateTime.utc().minus({ hours: 1 }).toMillis(),
});

it("removes the old version of a file that Riven replaced", async ({
  dataSourceMap,
  logger,
  plex,
  plugin,
  settings,
}) => {
  const filesReplacedHook = plugin.hooks["riven.media-item.files.replaced"];

  expect.assert(filesReplacedHook);

  plex.addItem("100", "movie", {
    1: [{ path: previousPath, exists: false }],
    2: [{ path, exists: true }],
  });

  await filesReplacedHook({
    dataSources: dataSourceMap,
    settings,
    logger,
    event: createEvent(),
  });

  expect(plex.removedVersions).toStrictEqual(["100/1"]);
});

describe("with the setting off", () => {
  it.override(
    "settings",
    createMockPluginSettings(PlexSettings, {
      plexLibraryPath: "plex-library-path",
      plexServerUrl: "http://localhost:32400",
      plexToken: "plex-token",
      removeReplacedVersions: false,
    }),
  );

  it("doesn't look in Plex at all", async ({
    dataSourceMap,
    logger,
    plex,
    plugin,
    settings,
  }) => {
    const filesReplacedHook = plugin.hooks["riven.media-item.files.replaced"];

    expect.assert(filesReplacedHook);

    plex.addItem("100", "movie", {
      1: [{ path: previousPath, exists: false }],
      2: [{ path, exists: true }],
    });

    await filesReplacedHook({
      dataSources: dataSourceMap,
      settings,
      logger,
      event: createEvent(),
    });

    expect(plex.listCount).toBe(0);
    expect(plex.removedVersions).toStrictEqual([]);
  });
});
